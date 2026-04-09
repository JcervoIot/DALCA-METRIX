import express from "express";
import cors from "cors";
import "dotenv/config";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import ExcelJS from "exceljs";
import { calculateCriticalPath } from "./engine/cpm-logic.js";
import { calculateProjectApuCost, calculateSpaceApuCost } from "./engine/apu-cost-engine.js";
import {
  closeProjectRevision,
  createAddendumRevision,
  listProjectRevisions,
} from "./engine/revision-engine.js";
import { computeVariablesDAG } from "./engine/expert-variables.js";

const app = express();
app.use(cors());
app.use(express.json());

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

import { initAuth } from './auth.js'
const { router: authRouter, requireAuth, requireRole } = initAuth(prisma)
app.use('/api/auth', authRouter)

// Middlewares de logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

const PORT = 3002;

function buildExportTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

async function ensureExportsDir(): Promise<string> {
  const dir = path.join(process.cwd(), "logs", "exports");
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

function csvEscape(value: any): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
  if (s.includes(",") || s.includes("\n")) return `"${s}"`;
  return s;
}

function toSafeNumber(value: any, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toSafeText(value: any): string {
  return String(value || "").trim();
}

function normalizeStandaloneBudgetItems(items: any[] = []) {
  return (Array.isArray(items) ? items : []).map((raw, index) => {
    const tipoItemRaw = toSafeText(raw?.tipoItem || "MATERIAL").toUpperCase();
    const tipoItem = tipoItemRaw === "PARTIDA_GLOBAL" ? "PARTIDA_GLOBAL" : "MATERIAL";
    const cantidad = Math.max(0, toSafeNumber(raw?.cantidad, 0));
    const precioUnitarioBase = Math.max(0, toSafeNumber(raw?.precioUnitarioBase, 0));
    const descuentoPct = Math.min(100, Math.max(0, toSafeNumber(raw?.descuentoPct, 0)));
    const precioUnitarioFinal = Number((precioUnitarioBase * (1 - descuentoPct / 100)).toFixed(2));
    const importe = Number((cantidad * precioUnitarioFinal).toFixed(2));

    return {
      tipoItem,
      orden: index + 1,
      materialId: toSafeText(raw?.materialId),
      nombreMaterial: toSafeText(raw?.nombreMaterial),
      categoria: toSafeText(raw?.categoria),
      unidad: toSafeText(raw?.unidad),
      cantidad,
      precioUnitarioBase,
      descuentoPct,
      precioUnitarioFinal,
      importe,
    };
  });
}

function computeStandaloneBudgetTotals(items: any[], aplicaIva: boolean, ivaPct: number) {
  const subtotal = Number(items.reduce((acc, item) => acc + toSafeNumber(item?.importe, 0), 0).toFixed(2));
  const descuentoTotal = Number(
    items
      .reduce(
        (acc, item) =>
          acc +
          (toSafeNumber(item?.cantidad, 0) *
            (toSafeNumber(item?.precioUnitarioBase, 0) - toSafeNumber(item?.precioUnitarioFinal, 0))),
        0
      )
      .toFixed(2)
  );
  const ivaMonto = aplicaIva ? Number((subtotal * (ivaPct / 100)).toFixed(2)) : 0;
  const total = Number((subtotal + ivaMonto).toFixed(2));
  return { subtotal, descuentoTotal, ivaMonto, total };
}

const ROLE_RECIPE_ALIAS_TO_CANONICAL: Record<string, string> = {
  BASE: "BASE",
  BASE_COAT: "CAPA_BASE",
  BASECOAT: "CAPA_BASE",
  PRIMER: "IMPRIMANTE",
  JOINT_SEAL: "SELLADOR_JUNTAS",
  JOINTSEAL: "SELLADOR_JUNTAS",
  WEAR_COAT: "CAPA_MEDIA",
  WEARCOAT: "CAPA_MEDIA",
  CAPA_DESGASTE: "CAPA_MEDIA",
  CAPA_MEDIA: "CAPA_MEDIA",
  TOP_COAT: "CAPA_FINAL",
  TOPCOAT: "CAPA_FINAL",
  BROADCAST: "ESPOLVOREO",
  DEP: "DEPENDIENTE",
  DEPENDIENTE: "DEPENDIENTE",
  MOD: "MODIFICADOR",
  MODIFICADOR: "MODIFICADOR",
  ACTIVADOR: "ACTIVADOR",
  CONSUMIBLE: "CONSUMIBLE",
  HERRAMIENTA: "HERRAMIENTA",
  REFUERZO: "REFUERZO",
  ACABADO: "ACABADO",
  COMPLEMENTARIO: "COMPLEMENTARIO",
};

const ROLE_RECIPE_CATALOG: Array<{ codigo: string; nombre: string; grupo: string; orden: number; descripcion: string }> = [
  {
    codigo: "BASE",
    nombre: "Base",
    grupo: "SISTEMA_BASE",
    orden: 10,
    descripcion: "Capa o insumo base del sistema sobre la cual se soportan dependencias.",
  },
  {
    codigo: "IMPRIMANTE",
    nombre: "Imprimante",
    grupo: "PREPARACION_SUSTRATO",
    orden: 20,
    descripcion: "Promotor de adherencia para la preparación inicial del sustrato.",
  },
  {
    codigo: "SELLADOR_JUNTAS",
    nombre: "Sellador de Juntas",
    grupo: "TRATAMIENTO_JUNTAS",
    orden: 30,
    descripcion: "Material para sellado y tratamiento de juntas o encuentros.",
  },
  {
    codigo: "CAPA_BASE",
    nombre: "Capa Base",
    grupo: "SISTEMA_MULTICAPA",
    orden: 40,
    descripcion: "Primera capa funcional del sistema de recubrimiento multicapa.",
  },
  {
    codigo: "ESPOLVOREO",
    nombre: "Espolvoreo",
    grupo: "SISTEMA_MULTICAPA",
    orden: 50,
    descripcion: "Capa de esparcido/broadcast para generar anclaje, textura o refuerzo intermedio.",
  },
  {
    codigo: "CAPA_MEDIA",
    nombre: "Capa Media",
    grupo: "SISTEMA_MULTICAPA",
    orden: 60,
    descripcion: "Capa intermedia de transición del sistema multicapa con aporte funcional.",
  },
  {
    codigo: "CAPA_FINAL",
    nombre: "Capa Final",
    grupo: "SISTEMA_MULTICAPA",
    orden: 70,
    descripcion: "Capa de terminación (top coat) para protección y acabado final.",
  },
  {
    codigo: "DEPENDIENTE",
    nombre: "Dependiente",
    grupo: "SOPORTE_CALCULO",
    orden: 80,
    descripcion: "Insumo cuyo consumo depende de otro material base o de una relación de cálculo.",
  },
  {
    codigo: "MODIFICADOR",
    nombre: "Modificador",
    grupo: "SOPORTE_CALCULO",
    orden: 90,
    descripcion: "Insumo que modifica propiedades de mezcla o comportamiento del sistema.",
  },
  {
    codigo: "REFUERZO",
    nombre: "Refuerzo",
    grupo: "SOPORTE_CALCULO",
    orden: 100,
    descripcion: "Insumo de refuerzo mecánico o de control de fisuración.",
  },
  {
    codigo: "ACABADO",
    nombre: "Acabado",
    grupo: "SOPORTE_CALCULO",
    orden: 110,
    descripcion: "Insumo de acabado superficial fuera de una secuencia multicapa explícita.",
  },
  {
    codigo: "COMPLEMENTARIO",
    nombre: "Complementario",
    grupo: "SOPORTE_CALCULO",
    orden: 120,
    descripcion: "Insumo complementario sin rol principal de capa dentro del sistema.",
  },
];

async function ensureTemplateToolTable() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "TemplateHerramienta" (
      "id" TEXT PRIMARY KEY,
      "templateId" TEXT NOT NULL,
      "equipoId" TEXT NOT NULL,
      "formulaConsumo" TEXT NOT NULL DEFAULT '1',
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "TemplateHerramienta_templateId_fkey"
        FOREIGN KEY ("templateId") REFERENCES "ActividadTemplate"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "TemplateHerramienta_equipoId_fkey"
        FOREIGN KEY ("equipoId") REFERENCES "Equipo"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "TemplateHerramienta_templateId_equipoId_key"
    ON "TemplateHerramienta"("templateId", "equipoId");
  `);
}

async function ensureTemplatePersonalTable() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "TemplatePersonalRequerido" (
      "id" TEXT PRIMARY KEY,
      "templateId" TEXT NOT NULL,
      "equipo" TEXT NOT NULL,
      "nivel" TEXT NOT NULL,
      "cantidad" INTEGER NOT NULL DEFAULT 1,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "TemplatePersonalRequerido_templateId_fkey"
        FOREIGN KEY ("templateId") REFERENCES "ActividadTemplate"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "TemplatePersonalRequerido_templateId_equipo_nivel_key"
    ON "TemplatePersonalRequerido"("templateId", "equipo", "nivel");
  `);
}

async function ensurePersonalCarnetInfrastructure() {
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "Personal"
    ADD COLUMN IF NOT EXISTS "carnet" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE SEQUENCE IF NOT EXISTS personal_carnet_seq START WITH 1 INCREMENT BY 1;
  `);

  await (prisma as any).$executeRawUnsafe(`
    SELECT setval(
      'personal_carnet_seq',
      GREATEST(
        (
          SELECT COALESCE(MAX(CAST(SUBSTRING("carnet" FROM 5) AS INTEGER)), 0)
          FROM "Personal"
          WHERE "carnet" ~ '^DCS-[0-9]+$'
        ),
        1
      ),
      true
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Personal"
    SET "carnet" = 'DCS-' || LPAD(nextval('personal_carnet_seq')::text, 4, '0')
    WHERE "carnet" IS NULL OR TRIM("carnet") = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "Personal_carnet_key"
    ON "Personal" ("carnet");
  `);
}

function normalizeCarnetInput(rawCarnet: unknown) {
  const text = String(rawCarnet || "").trim().toUpperCase();
  if (!text) return "";
  const match = text.match(/^DCS-(\d+)$/);
  if (!match) return "";
  return `DCS-${match[1].padStart(4, "0")}`;
}

async function listPersonalRows(db: any, personalId?: string) {
  const hasIdFilter = typeof personalId === "string" && personalId.trim().length > 0;
  const rows = hasIdFilter
    ? await db.$queryRawUnsafe(
        `SELECT
          p."id",
          p."nombre",
          p."equipo",
          p."nivel",
          p."especialidadId",
          p."certificacion",
          p."puntuacion",
          p."costoDia",
          p."disponible",
          p."carnet",
          e."id" AS "especialidad_id",
          e."nombre" AS "especialidad_nombre",
          e."sector" AS "especialidad_sector"
        FROM "Personal" p
        LEFT JOIN "Especialidad" e ON e."id" = p."especialidadId"
        WHERE p."id" = $1
        ORDER BY p."nombre" ASC`,
        personalId
      )
    : await db.$queryRawUnsafe(
        `SELECT
          p."id",
          p."nombre",
          p."equipo",
          p."nivel",
          p."especialidadId",
          p."certificacion",
          p."puntuacion",
          p."costoDia",
          p."disponible",
          p."carnet",
          e."id" AS "especialidad_id",
          e."nombre" AS "especialidad_nombre",
          e."sector" AS "especialidad_sector"
        FROM "Personal" p
        LEFT JOIN "Especialidad" e ON e."id" = p."especialidadId"
        ORDER BY p."nombre" ASC`
      );

  return (rows || []).map((row: any) => ({
    id: String(row?.id || ""),
    nombre: String(row?.nombre || ""),
    equipo: String(row?.equipo || "OPERATIVO"),
    nivel: String(row?.nivel || "JOURNEYMAN"),
    especialidadId: row?.especialidadId ? String(row.especialidadId) : null,
    certificacion: row?.certificacion ? String(row.certificacion) : null,
    puntuacion: Number(row?.puntuacion || 0),
    costoDia: Number(row?.costoDia || 0),
    disponible: Boolean(row?.disponible),
    carnet: row?.carnet ? String(row.carnet) : "",
    especialidad: row?.especialidad_id
      ? {
          id: String(row.especialidad_id),
          nombre: String(row.especialidad_nombre || ""),
          sector: row?.especialidad_sector ? String(row.especialidad_sector) : null,
        }
      : null,
  }));
}

async function ensureTemplateSupplyColumns() {
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "templates_insumos"
    ADD COLUMN IF NOT EXISTS "tipoDependenciaCalculo" TEXT NOT NULL DEFAULT 'POR_RESULTADO_BASE';
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "templates_insumos"
    ADD COLUMN IF NOT EXISTS "dependeDeMaterialId" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "templates_insumos"
    ADD COLUMN IF NOT EXISTS "ordenCalculo" INTEGER NOT NULL DEFAULT 0;
  `);
}

async function ensureEspacioSubGeometriasColumn() {
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "Espacio"
    ADD COLUMN IF NOT EXISTS "subGeometrias" JSONB DEFAULT '[]'::jsonb;
  `);
}

async function ensureExpertMvpCore() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "FuncionTecnica" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "descripcion" TEXT,
      "categoria" TEXT,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Unidad" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "simbolo" TEXT NOT NULL,
      "tipo" TEXT NOT NULL,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ConversionUnidad" (
      "id" TEXT PRIMARY KEY,
      "unidadOrigenId" TEXT NOT NULL,
      "unidadDestinoId" TEXT NOT NULL,
      "factor" DOUBLE PRECISION NOT NULL,
      "offset" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "ConversionUnidad_unidadOrigenId_fkey"
        FOREIGN KEY ("unidadOrigenId") REFERENCES "Unidad"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "ConversionUnidad_unidadDestinoId_fkey"
        FOREIGN KEY ("unidadDestinoId") REFERENCES "Unidad"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "ConversionUnidad_origen_destino_unique"
        UNIQUE ("unidadOrigenId", "unidadDestinoId")
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialTecnico" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "categoria" TEXT NOT NULL,
      "funcionTecnicaId" TEXT,
      "unidadBaseId" TEXT,
      "descripcion" TEXT,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "MaterialTecnico_funcionTecnicaId_fkey"
        FOREIGN KEY ("funcionTecnicaId") REFERENCES "FuncionTecnica"("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT "MaterialTecnico_unidadBaseId_fkey"
        FOREIGN KEY ("unidadBaseId") REFERENCES "Unidad"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "Material"
    ADD COLUMN IF NOT EXISTS "materialTecnicoId" TEXT,
    ADD COLUMN IF NOT EXISTS "prioridadProveedor" INT,
    ADD COLUMN IF NOT EXISTS "unidadPresentacionId" TEXT,
    ADD COLUMN IF NOT EXISTS "precioReferencial" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "activo" BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS "marcadoParaBorrar" BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS "fechaMarcadoBorrado" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "familiaTecnica" TEXT,
    ADD COLUMN IF NOT EXISTS "subfamiliaTecnica" TEXT,
    ADD COLUMN IF NOT EXISTS "rolRecetaSugerido" TEXT,
    ADD COLUMN IF NOT EXISTS "tiposDependenciaPermitidos" TEXT,
    ADD COLUMN IF NOT EXISTS "ordenCatalogo" INT NOT NULL DEFAULT 0;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_materialTecnicoId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_materialTecnicoId_fkey"
          FOREIGN KEY ("materialTecnicoId") REFERENCES "MaterialTecnico"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_unidadPresentacionId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_unidadPresentacionId_fkey"
          FOREIGN KEY ("unidadPresentacionId") REFERENCES "Unidad"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_materialTecnicoId"
    ON "Material" ("materialTecnicoId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_prioridadProveedor"
    ON "Material" ("prioridadProveedor");
  `);

  const unidadesBase = [
    { id: "u-l", nombre: "Litro", simbolo: "L", tipo: "VOLUMEN" },
    { id: "u-gal", nombre: "Galon", simbolo: "gal", tipo: "VOLUMEN" },
    { id: "u-kg", nombre: "Kilogramo", simbolo: "kg", tipo: "MASA" },
    { id: "u-saco-42_5", nombre: "Saco Cemento 42.5kg", simbolo: "saco", tipo: "UNIDAD" },
    { id: "u-m2", nombre: "Metro Cuadrado", simbolo: "m2", tipo: "AREA" },
    { id: "u-m3", nombre: "Metro Cubico", simbolo: "m3", tipo: "VOLUMEN" },
  ];

  for (const unidad of unidadesBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "Unidad" ("id", "nombre", "simbolo", "tipo")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "simbolo" = EXCLUDED."simbolo",
           "tipo" = EXCLUDED."tipo"`,
      unidad.id,
      unidad.nombre,
      unidad.simbolo,
      unidad.tipo
    );
  }

  const conversionesBase = [
    { id: "conv-gal-l", origen: "u-gal", destino: "u-l", factor: 3.78541, offset: 0 },
    { id: "conv-l-gal", origen: "u-l", destino: "u-gal", factor: 1 / 3.78541, offset: 0 },
    { id: "conv-saco-kg", origen: "u-saco-42_5", destino: "u-kg", factor: 42.5, offset: 0 },
    { id: "conv-kg-saco", origen: "u-kg", destino: "u-saco-42_5", factor: 1 / 42.5, offset: 0 },
  ];

  for (const conv of conversionesBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "ConversionUnidad" ("id", "unidadOrigenId", "unidadDestinoId", "factor", "offset")
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ("unidadOrigenId", "unidadDestinoId") DO UPDATE
       SET "factor" = EXCLUDED."factor",
           "offset" = EXCLUDED."offset"`,
      conv.id,
      conv.origen,
      conv.destino,
      conv.factor,
      conv.offset
    );
  }

  const funcionesTecnicasBase = [
    { id: "ft-impermeabilizar", nombre: "Impermeabilizar", descripcion: "Control de ingreso de agua", categoria: "PROTECCION" },
    { id: "ft-adherir", nombre: "Adherir", descripcion: "Mejora de adherencia entre capas", categoria: "PREPARACION" },
    { id: "ft-sellar", nombre: "Sellar", descripcion: "Sellado de juntas y fisuras", categoria: "SELLADO" },
    { id: "ft-proteger-uv", nombre: "Proteger UV", descripcion: "Resistencia a radiacion ultravioleta", categoria: "DURABILIDAD" },
  ];

  for (const fn of funcionesTecnicasBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "FuncionTecnica" ("id", "nombre", "descripcion", "categoria")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "descripcion" = EXCLUDED."descripcion",
           "categoria" = EXCLUDED."categoria"`,
      fn.id,
      fn.nombre,
      fn.descripcion,
      fn.categoria
    );
  }

  const materialesTecnicosBase = [
    {
      id: "mt-primer-epoxico",
      nombre: "Primer Epoxico",
      categoria: "PRIMER",
      funcionTecnicaId: "ft-adherir",
      unidadBaseId: "u-l",
      descripcion: "Puente de adherencia para sustratos cementicios",
    },
    {
      id: "mt-membrana-pu-autonivelante",
      nombre: "Membrana Poliuretano Autonivelante",
      categoria: "MEMBRANA",
      funcionTecnicaId: "ft-impermeabilizar",
      unidadBaseId: "u-l",
      descripcion: "Membrana elastomerica para alto transito",
    },
    {
      id: "mt-plastificante-cementicio",
      nombre: "Plastificante Cementicio",
      categoria: "ADITIVO",
      funcionTecnicaId: "ft-impermeabilizar",
      unidadBaseId: "u-kg",
      descripcion: "Aditivo para mejorar trabajabilidad y reducir agua",
    },
    {
      id: "mt-sellador-pu",
      nombre: "Sellador Poliuretano",
      categoria: "SELLADOR",
      funcionTecnicaId: "ft-sellar",
      unidadBaseId: "u-kg",
      descripcion: "Sellado elastico de juntas activas",
    },
  ];

  for (const mt of materialesTecnicosBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "MaterialTecnico" ("id", "nombre", "categoria", "funcionTecnicaId", "unidadBaseId", "descripcion")
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "categoria" = EXCLUDED."categoria",
           "funcionTecnicaId" = EXCLUDED."funcionTecnicaId",
           "unidadBaseId" = EXCLUDED."unidadBaseId",
           "descripcion" = EXCLUDED."descripcion"`,
      mt.id,
      mt.nombre,
      mt.categoria,
      mt.funcionTecnicaId,
      mt.unidadBaseId,
      mt.descripcion
    );
  }

  // --- Dia 2: diagnostico, patologias, reglas y sistemas base ---
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "SistemaConstructivo"
    ADD COLUMN IF NOT EXISTS "categoria" TEXT,
    ADD COLUMN IF NOT EXISTS "nivelTrafico" TEXT,
    ADD COLUMN IF NOT EXISTS "exposicionUV" TEXT,
    ADD COLUMN IF NOT EXISTS "exposicionQuimica" TEXT,
    ADD COLUMN IF NOT EXISTS "exposicionAgua" TEXT,
    ADD COLUMN IF NOT EXISTS "prioridad" INT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Diagnostico" (
      "id" TEXT PRIMARY KEY,
      "proyectoId" TEXT,
      "tipoSuperficie" TEXT,
      "trafico" TEXT,
      "exposicionUV" TEXT,
      "exposicionAgua" TEXT,
      "exposicionQuimica" TEXT,
      "temperatura" DOUBLE PRECISION,
      "humedad" DOUBLE PRECISION,
      "pendiente" DOUBLE PRECISION,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "Diagnostico_proyectoId_fkey"
        FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Patologia" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "descripcion" TEXT,
      "severidadBase" INT NOT NULL DEFAULT 1,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "DiagnosticoPatologia" (
      "id" TEXT PRIMARY KEY,
      "diagnosticoId" TEXT NOT NULL,
      "patologiaId" TEXT NOT NULL,
      "severidad" INT NOT NULL DEFAULT 1,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "DiagnosticoPatologia_diagnosticoId_fkey"
        FOREIGN KEY ("diagnosticoId") REFERENCES "Diagnostico"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "DiagnosticoPatologia_patologiaId_fkey"
        FOREIGN KEY ("patologiaId") REFERENCES "Patologia"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "DiagnosticoPatologia_unique" UNIQUE ("diagnosticoId", "patologiaId")
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ReglaTecnica" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL,
      "condicion" JSONB NOT NULL DEFAULT '{}'::jsonb,
      "pesoScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "sistemaConstructivoId" TEXT,
      "prioridad" INT NOT NULL DEFAULT 100,
      "activa" BOOLEAN NOT NULL DEFAULT TRUE,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "ReglaTecnica_sistemaConstructivoId_fkey"
        FOREIGN KEY ("sistemaConstructivoId") REFERENCES "SistemaConstructivo"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "SistemaCapa" (
      "id" TEXT PRIMARY KEY,
      "sistemaConstructivoId" TEXT NOT NULL,
      "orden" INT NOT NULL,
      "codigo" TEXT,
      "nombre" TEXT NOT NULL,
      "descripcion" TEXT,
      "funcionTecnicaId" TEXT,
      "formulaConsumo" TEXT NOT NULL DEFAULT 'ResultadoBase',
      "unidadResultado" TEXT NOT NULL DEFAULT 'm2',
      "obligatoria" BOOLEAN NOT NULL DEFAULT TRUE,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "SistemaCapa_sistemaConstructivoId_fkey"
        FOREIGN KEY ("sistemaConstructivoId") REFERENCES "SistemaConstructivo"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "SistemaCapa_funcionTecnicaId_fkey"
        FOREIGN KEY ("funcionTecnicaId") REFERENCES "FuncionTecnica"("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT "SistemaCapa_unique_orden" UNIQUE ("sistemaConstructivoId", "orden")
    );
  `);

  const sistemasBase = [
    {
      id: "sc-pu-vehicular",
      nombre: "Sistema PU Trafico Vehicular",
      descripcion: "Sistema elastomerico de alto desempeno para transito vehicular",
      categoria: "IMPERMEABILIZACION",
      nivelTrafico: "PESADO",
      exposicionUV: "ALTA",
      exposicionQuimica: "MEDIA",
      exposicionAgua: "ALTA",
      prioridad: 1,
    },
    {
      id: "sc-cementicio-flex",
      nombre: "Sistema Cementicio Flexible",
      descripcion: "Sistema cementicio modificado para impermeabilizacion general",
      categoria: "IMPERMEABILIZACION",
      nivelTrafico: "MEDIO",
      exposicionUV: "MEDIA",
      exposicionQuimica: "BAJA",
      exposicionAgua: "ALTA",
      prioridad: 2,
    },
    {
      id: "sc-acrilico-reforzado",
      nombre: "Sistema Acrilico Reforzado",
      descripcion: "Sistema acrilico para cubiertas con transito liviano",
      categoria: "RECUBRIMIENTO",
      nivelTrafico: "LIVIANO",
      exposicionUV: "ALTA",
      exposicionQuimica: "BAJA",
      exposicionAgua: "MEDIA",
      prioridad: 3,
    },
  ];

  for (const sistema of sistemasBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "SistemaConstructivo"
         ("id", "nombre", "descripcion", "categoria", "nivelTrafico", "exposicionUV", "exposicionQuimica", "exposicionAgua", "prioridad")
       VALUES
         ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "descripcion" = EXCLUDED."descripcion",
           "categoria" = EXCLUDED."categoria",
           "nivelTrafico" = EXCLUDED."nivelTrafico",
           "exposicionUV" = EXCLUDED."exposicionUV",
           "exposicionQuimica" = EXCLUDED."exposicionQuimica",
           "exposicionAgua" = EXCLUDED."exposicionAgua",
           "prioridad" = EXCLUDED."prioridad"`,
      sistema.id,
      sistema.nombre,
      sistema.descripcion,
      sistema.categoria,
      sistema.nivelTrafico,
      sistema.exposicionUV,
      sistema.exposicionQuimica,
      sistema.exposicionAgua,
      sistema.prioridad
    );
  }

  const capasBase = [
    {
      id: "scapa-pu-01",
      sistemaConstructivoId: "sc-pu-vehicular",
      orden: 1,
      codigo: "PU-BASE-01",
      nombre: "Imprimacion de adherencia",
      descripcion: "Primer compatible sobre sustrato preparado",
      funcionTecnicaId: "ft-adherir",
      formulaConsumo: "ResultadoBase * 0.25",
      unidadResultado: "L",
      obligatoria: true,
    },
    {
      id: "scapa-pu-02",
      sistemaConstructivoId: "sc-pu-vehicular",
      orden: 2,
      codigo: "PU-MEM-02",
      nombre: "Membrana PU autonivelante",
      descripcion: "Capa principal impermeable de alto desempeno",
      funcionTecnicaId: "ft-impermeabilizar",
      formulaConsumo: "ResultadoBase * 1.5",
      unidadResultado: "kg",
      obligatoria: true,
    },
    {
      id: "scapa-pu-03",
      sistemaConstructivoId: "sc-pu-vehicular",
      orden: 3,
      codigo: "PU-TOP-03",
      nombre: "Top coat de proteccion UV",
      descripcion: "Sellado y proteccion final",
      funcionTecnicaId: "ft-proteger-uv",
      formulaConsumo: "ResultadoBase * 0.20",
      unidadResultado: "L",
      obligatoria: true,
    },
    {
      id: "scapa-cem-01",
      sistemaConstructivoId: "sc-cementicio-flex",
      orden: 1,
      codigo: "CEM-BASE-01",
      nombre: "Lechada de adherencia",
      descripcion: "Puente de adherencia inicial",
      funcionTecnicaId: "ft-adherir",
      formulaConsumo: "ResultadoBase * 0.35",
      unidadResultado: "kg",
      obligatoria: true,
    },
    {
      id: "scapa-cem-02",
      sistemaConstructivoId: "sc-cementicio-flex",
      orden: 2,
      codigo: "CEM-MEM-02",
      nombre: "Mortero cementicio impermeable",
      descripcion: "Capa impermeable base",
      funcionTecnicaId: "ft-impermeabilizar",
      formulaConsumo: "ResultadoBase * 2.20",
      unidadResultado: "kg",
      obligatoria: true,
    },
    {
      id: "scapa-cem-03",
      sistemaConstructivoId: "sc-cementicio-flex",
      orden: 3,
      codigo: "CEM-SELL-03",
      nombre: "Sellado de juntas y puntos criticos",
      descripcion: "Refuerzo en encuentros, juntas y fisuras",
      funcionTecnicaId: "ft-sellar",
      formulaConsumo: "Perimetro * 0.08",
      unidadResultado: "kg",
      obligatoria: true,
    },
    {
      id: "scapa-acr-01",
      sistemaConstructivoId: "sc-acrilico-reforzado",
      orden: 1,
      codigo: "ACR-BASE-01",
      nombre: "Imprimacion acrilica",
      descripcion: "Sellado inicial de porosidad",
      funcionTecnicaId: "ft-adherir",
      formulaConsumo: "ResultadoBase * 0.18",
      unidadResultado: "L",
      obligatoria: true,
    },
    {
      id: "scapa-acr-02",
      sistemaConstructivoId: "sc-acrilico-reforzado",
      orden: 2,
      codigo: "ACR-MEM-02",
      nombre: "Membrana acrilica reforzada",
      descripcion: "Capa continua de proteccion",
      funcionTecnicaId: "ft-impermeabilizar",
      formulaConsumo: "ResultadoBase * 1.10",
      unidadResultado: "L",
      obligatoria: true,
    },
    {
      id: "scapa-acr-03",
      sistemaConstructivoId: "sc-acrilico-reforzado",
      orden: 3,
      codigo: "ACR-TOP-03",
      nombre: "Acabado elastomerico final",
      descripcion: "Proteccion UV y terminacion",
      funcionTecnicaId: "ft-proteger-uv",
      formulaConsumo: "ResultadoBase * 0.25",
      unidadResultado: "L",
      obligatoria: true,
    },
  ];

  for (const capa of capasBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "SistemaCapa" ("id", "sistemaConstructivoId", "orden", "codigo", "nombre", "descripcion", "funcionTecnicaId", "formulaConsumo", "unidadResultado", "obligatoria")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT ("id") DO UPDATE
       SET "sistemaConstructivoId" = EXCLUDED."sistemaConstructivoId",
           "orden" = EXCLUDED."orden",
           "codigo" = EXCLUDED."codigo",
           "nombre" = EXCLUDED."nombre",
           "descripcion" = EXCLUDED."descripcion",
           "funcionTecnicaId" = EXCLUDED."funcionTecnicaId",
           "formulaConsumo" = EXCLUDED."formulaConsumo",
           "unidadResultado" = EXCLUDED."unidadResultado",
           "obligatoria" = EXCLUDED."obligatoria"`,
      capa.id,
      capa.sistemaConstructivoId,
      capa.orden,
      capa.codigo,
      capa.nombre,
      capa.descripcion,
      capa.funcionTecnicaId,
      capa.formulaConsumo,
      capa.unidadResultado,
      capa.obligatoria
    );
  }

  const patologiasBase = [
    { id: "pat-filtracion", nombre: "Filtracion", descripcion: "Ingreso no deseado de agua", severidadBase: 3 },
    { id: "pat-fisuracion", nombre: "Fisuracion", descripcion: "Fisuras por movimiento o retraccion", severidadBase: 2 },
    { id: "pat-desgaste", nombre: "Desgaste", descripcion: "Deterioro por uso/transito", severidadBase: 2 },
  ];

  for (const patologia of patologiasBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "Patologia" ("id", "nombre", "descripcion", "severidadBase")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "descripcion" = EXCLUDED."descripcion",
           "severidadBase" = EXCLUDED."severidadBase"`,
      patologia.id,
      patologia.nombre,
      patologia.descripcion,
      patologia.severidadBase
    );
  }

  const reglasBase = [
    {
      id: "regla-trafico-vehicular-pu",
      nombre: "Priorizar PU para trafico vehicular",
      condicion: { field: "trafico", op: "eq", value: "VEHICULAR" },
      pesoScore: 50,
      sistemaConstructivoId: "sc-pu-vehicular",
      prioridad: 1,
    },
    {
      id: "regla-uv-alta-pu",
      nombre: "UV alta favorece PU",
      condicion: { field: "exposicionUV", op: "eq", value: "ALTA" },
      pesoScore: 20,
      sistemaConstructivoId: "sc-pu-vehicular",
      prioridad: 2,
    },
    {
      id: "regla-uv-alta-acrilico",
      nombre: "UV alta favorece acrilico reforzado",
      condicion: { field: "exposicionUV", op: "eq", value: "ALTA" },
      pesoScore: 15,
      sistemaConstructivoId: "sc-acrilico-reforzado",
      prioridad: 3,
    },
    {
      id: "regla-quimica-alta-cementicio-penaliza",
      nombre: "Exposicion quimica alta penaliza cementicio",
      condicion: { field: "exposicionQuimica", op: "eq", value: "ALTA" },
      pesoScore: -25,
      sistemaConstructivoId: "sc-cementicio-flex",
      prioridad: 4,
    },
  ];

  for (const regla of reglasBase) {
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "ReglaTecnica" ("id", "nombre", "condicion", "pesoScore", "sistemaConstructivoId", "prioridad", "activa")
       VALUES ($1, $2, $3::jsonb, $4, $5, $6, TRUE)
       ON CONFLICT ("id") DO UPDATE
       SET "nombre" = EXCLUDED."nombre",
           "condicion" = EXCLUDED."condicion",
           "pesoScore" = EXCLUDED."pesoScore",
           "sistemaConstructivoId" = EXCLUDED."sistemaConstructivoId",
           "prioridad" = EXCLUDED."prioridad",
           "activa" = TRUE`,
      regla.id,
      regla.nombre,
      JSON.stringify(regla.condicion),
      Number(regla.pesoScore),
      regla.sistemaConstructivoId,
      Number(regla.prioridad)
    );
  }

  // --- Dia 5: mapeo comercial y precios base para escenarios ---
  const normalize = (value: any) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const inferPriority = (material: any): number => {
    const marca = normalize(material?.marca);
    if (marca.includes("toxement")) return 1;
    if (marca.includes("sika") || marca.includes("dalca")) return 2;
    if (marca.includes("import") || marca.includes("intl")) return 3;
    return 4;
  };

  const inferMaterialTecnicoId = (material: any): string | null => {
    const name = normalize(material?.nombre);
    const category = normalize(material?.categoria);

    if (
      name.includes("plastol") ||
      name.includes("toxement 1a") ||
      name.includes("plastif") ||
      category.includes("aditivo")
    ) {
      return "mt-plastificante-cementicio";
    }

    if (name.includes("epotoc") || name.includes("primer")) {
      return "mt-primer-epoxico";
    }

    if (
      name.includes("sellador") ||
      name.includes("vulkem 116") ||
      name.includes("45 ssl")
    ) {
      return "mt-sellador-pu";
    }

    if (
      name.includes("aquazero") ||
      name.includes("vulkem") ||
      name.includes("euco") ||
      name.includes("membrana") ||
      category.includes("imper") ||
      category.includes("membrana")
    ) {
      if (name.includes("malla") || name.includes("fibra")) return null;
      return "mt-membrana-pu-autonivelante";
    }

    return null;
  };

  const inferBasePrice = (material: any): number => {
    const name = normalize(material?.nombre);
    const category = normalize(material?.categoria);

    if (name.includes("cemento")) return 9;
    if (name.includes("arena") || name.includes("piedra")) return 30;
    if (name.includes("plastol") || name.includes("aditivo") || name.includes("toxement 1a")) return 35;
    if (name.includes("vulkem")) return 120;
    if (name.includes("aquazero")) return 150;
    if (name.includes("eucoplus") || name.includes("eucoproof") || name.includes("euco")) return 110;
    if (name.includes("primer") || name.includes("epotoc")) return 95;
    if (name.includes("sellador")) return 45;
    if (category.includes("imper")) return 95;
    return 25;
  };

  const materialsForCommercial: any[] = await (prisma as any).material.findMany({
    select: { id: true, nombre: true, marca: true, categoria: true },
  });

  for (const material of materialsForCommercial) {
    const mappedTecnicoId = inferMaterialTecnicoId(material);
    const mappedPriority = inferPriority(material);

    await (prisma as any).$executeRawUnsafe(
      `UPDATE "Material"
       SET
         "materialTecnicoId" = COALESCE("materialTecnicoId", $2),
         "prioridadProveedor" = COALESCE("prioridadProveedor", $3),
         "activo" = COALESCE("activo", TRUE)
       WHERE "id" = $1`,
      material.id,
      mappedTecnicoId,
      mappedPriority
    );
  }

  // Correccion de falsos positivos de mapeo tecnico en catalogos legacy.
  await (prisma as any).$executeRawUnsafe(
    `UPDATE "Material"
     SET "materialTecnicoId" = NULL
     WHERE (LOWER("nombre") LIKE '%malla%' OR LOWER("nombre") LIKE '%fibra%')
       AND "materialTecnicoId" IN ('mt-membrana-pu-autonivelante', 'mt-plastificante-cementicio')`
  );

  const distributors: any[] = await (prisma as any).distribuidor.findMany({
    select: { id: true, nombre: true, origen: true },
  });

  const toxementDistributor =
    distributors.find((d: any) => normalize(d?.nombre).includes("tox")) ||
    distributors.find((d: any) => normalize(d?.origen) === "nacional") ||
    distributors[0] ||
    null;

  const defaultDistributor =
    distributors.find((d: any) => normalize(d?.origen) === "nacional") ||
    distributors[0] ||
    null;

  if (toxementDistributor || defaultDistributor) {
    const materialsWithSupplyCount: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT m."id", m."nombre", m."marca", m."categoria", COALESCE(COUNT(s."id"), 0) AS "supplyCount"
       FROM "Material" m
       LEFT JOIN "Suministro" s ON s."materialId" = m."id"
       GROUP BY m."id", m."nombre", m."marca", m."categoria"`
    );

    for (const material of materialsWithSupplyCount) {
      const supplyCount = Number(material?.supplyCount || 0);
      if (supplyCount > 0) continue;

      const isTox = normalize(material?.marca).includes("toxement");
      const distributorId = (isTox ? toxementDistributor : defaultDistributor)?.id || toxementDistributor?.id || defaultDistributor?.id;
      if (!distributorId) continue;

      const precioBase = inferBasePrice(material);

      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO "Suministro" ("id", "materialId", "distribuidorId", "precioCompraUSD", "disponibilidad", "fechaUpdate")
         VALUES ($1, $2, $3, $4, TRUE, NOW())
         ON CONFLICT ("materialId", "distribuidorId") DO UPDATE
         SET "precioCompraUSD" = EXCLUDED."precioCompraUSD",
             "disponibilidad" = TRUE,
             "fechaUpdate" = NOW()`,
        randomUUID(),
        String(material.id),
        String(distributorId),
        Number(precioBase)
      );
    }
  }

  // --- Dia 6: trazabilidad de origen experto y anti-duplicidad ---
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "AsignacionRecurso"
    ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'MANUAL',
    ADD COLUMN IF NOT EXISTS "traceId" TEXT,
    ADD COLUMN IF NOT EXISTS "cantidadTeorica" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "unidadTeorica" TEXT,
    ADD COLUMN IF NOT EXISTS "cantidadComercial" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "unidadComercial" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ExpertDecisionTrace" (
      "id" TEXT PRIMARY KEY,
      "tareaId" TEXT,
      "diagnosticoId" TEXT,
      "escenario" TEXT,
      "resumen" JSONB NOT NULL DEFAULT '{}'::jsonb,
      "payload" JSONB NOT NULL DEFAULT '{}'::jsonb,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "ExpertDecisionTrace_tareaId_fkey"
        FOREIGN KEY ("tareaId") REFERENCES "Tarea"("id")
        ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT "ExpertDecisionTrace_diagnosticoId_fkey"
        FOREIGN KEY ("diagnosticoId") REFERENCES "Diagnostico"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_asignacionrecurso_source"
    ON "AsignacionRecurso" ("source");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_asignacionrecurso_traceId"
    ON "AsignacionRecurso" ("traceId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_expertdecisiontrace_tarea"
    ON "ExpertDecisionTrace" ("tareaId", "creadoEn" DESC);
  `);
}

async function ensureMaterialTechSprint1() {
  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "MaterialTecnico"
    ADD COLUMN IF NOT EXISTS "code" TEXT,
    ADD COLUMN IF NOT EXISTS "nombreGenerico" TEXT,
    ADD COLUMN IF NOT EXISTS "tipoInsumo" TEXT,
    ADD COLUMN IF NOT EXISTS "baseQuimica" TEXT,
    ADD COLUMN IF NOT EXISTS "densidad" DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS "esKit" BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS "activo" BOOLEAN NOT NULL DEFAULT TRUE;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "MaterialTecnico_code_key"
    ON "MaterialTecnico" ("code")
    WHERE "code" IS NOT NULL;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialDependencia" (
      "id" TEXT PRIMARY KEY,
      "materialTecnicoId" TEXT NOT NULL,
      "materialTecnicoPadreId" TEXT NOT NULL,
      "fuenteCalculo" TEXT NOT NULL,
      "ratioMezcla" DOUBLE PRECISION,
      "orden" INT NOT NULL DEFAULT 0,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "MaterialDependencia_materialTecnicoId_fkey"
        FOREIGN KEY ("materialTecnicoId") REFERENCES "MaterialTecnico"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "MaterialDependencia_materialTecnicoPadreId_fkey"
        FOREIGN KEY ("materialTecnicoPadreId") REFERENCES "MaterialTecnico"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "MaterialDependencia_unique"
        UNIQUE ("materialTecnicoId", "materialTecnicoPadreId", "fuenteCalculo")
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_dependencia_hijo"
    ON "MaterialDependencia" ("materialTecnicoId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_dependencia_padre"
    ON "MaterialDependencia" ("materialTecnicoPadreId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialCompatibilidad" (
      "id" TEXT PRIMARY KEY,
      "materialTecnicoAId" TEXT NOT NULL,
      "materialTecnicoBId" TEXT NOT NULL,
      "tipo" TEXT NOT NULL,
      "regla" TEXT,
      "mensaje" TEXT,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "MaterialCompatibilidad_materialTecnicoAId_fkey"
        FOREIGN KEY ("materialTecnicoAId") REFERENCES "MaterialTecnico"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "MaterialCompatibilidad_materialTecnicoBId_fkey"
        FOREIGN KEY ("materialTecnicoBId") REFERENCES "MaterialTecnico"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "MaterialCompatibilidad_unique"
        UNIQUE ("materialTecnicoAId", "materialTecnicoBId")
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_compat_a"
    ON "MaterialCompatibilidad" ("materialTecnicoAId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_compat_b"
    ON "MaterialCompatibilidad" ("materialTecnicoBId");
  `);
}

async function ensureMaterialTaxonomyNormalization() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialCategoria" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialFamiliaTecnica" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "categoriaId" TEXT,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "MaterialFamiliaTecnica_categoriaId_fkey"
        FOREIGN KEY ("categoriaId") REFERENCES "MaterialCategoria"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialSubfamiliaTecnica" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "familiaId" TEXT,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "MaterialSubfamiliaTecnica_familiaId_fkey"
        FOREIGN KEY ("familiaId") REFERENCES "MaterialFamiliaTecnica"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialRolReceta" (
      "id" TEXT PRIMARY KEY,
      "codigo" TEXT NOT NULL UNIQUE,
      "nombre" TEXT NOT NULL,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "MaterialCategoria"
    ADD COLUMN IF NOT EXISTS "descripcionAyuda" TEXT,
    ADD COLUMN IF NOT EXISTS "grafoAyuda" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "MaterialFamiliaTecnica"
    ADD COLUMN IF NOT EXISTS "descripcionAyuda" TEXT,
    ADD COLUMN IF NOT EXISTS "grafoAyuda" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "MaterialSubfamiliaTecnica"
    ADD COLUMN IF NOT EXISTS "descripcionAyuda" TEXT,
    ADD COLUMN IF NOT EXISTS "grafoAyuda" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "MaterialRolReceta"
    ADD COLUMN IF NOT EXISTS "descripcionAyuda" TEXT,
    ADD COLUMN IF NOT EXISTS "grafoAyuda" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "Material"
    ADD COLUMN IF NOT EXISTS "categoriaId" TEXT,
    ADD COLUMN IF NOT EXISTS "familiaTecnicaId" TEXT,
    ADD COLUMN IF NOT EXISTS "subfamiliaTecnicaId" TEXT,
    ADD COLUMN IF NOT EXISTS "rolRecetaSugeridoId" TEXT;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_categoriaId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_categoriaId_fkey"
          FOREIGN KEY ("categoriaId") REFERENCES "MaterialCategoria"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_familiaTecnicaId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_familiaTecnicaId_fkey"
          FOREIGN KEY ("familiaTecnicaId") REFERENCES "MaterialFamiliaTecnica"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_subfamiliaTecnicaId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_subfamiliaTecnicaId_fkey"
          FOREIGN KEY ("subfamiliaTecnicaId") REFERENCES "MaterialSubfamiliaTecnica"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'Material_rolRecetaSugeridoId_fkey'
      ) THEN
        ALTER TABLE "Material"
          ADD CONSTRAINT "Material_rolRecetaSugeridoId_fkey"
          FOREIGN KEY ("rolRecetaSugeridoId") REFERENCES "MaterialRolReceta"("id")
          ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_categoriaId"
    ON "Material" ("categoriaId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_familiaTecnicaId"
    ON "Material" ("familiaTecnicaId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_subfamiliaTecnicaId"
    ON "Material" ("subfamiliaTecnicaId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "idx_material_rolRecetaSugeridoId"
    ON "Material" ("rolRecetaSugeridoId");
  `);

  for (const role of ROLE_RECIPE_CATALOG) {
    const roleId = `rol-${normalizeMaterialName(role.codigo).replace(/\s+/g, "-")}`;
    const existingByCode: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id" FROM "MaterialRolReceta" WHERE "codigo" = $1 LIMIT 1`,
      role.codigo
    );
    const canonicalRoleId = String(existingByCode?.[0]?.id || roleId);

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "MaterialRolReceta" ("id", "codigo", "nombre", "descripcionAyuda", "grafoAyuda")
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ("id") DO UPDATE
       SET "codigo" = EXCLUDED."codigo",
           "nombre" = EXCLUDED."nombre",
           "descripcionAyuda" = EXCLUDED."descripcionAyuda",
           "grafoAyuda" = EXCLUDED."grafoAyuda"`,
      canonicalRoleId,
      role.codigo,
      role.nombre,
      role.descripcion,
      JSON.stringify({ grupo: role.grupo, orden: role.orden })
    );

    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialRolReceta"
       SET "nombre" = $2,
           "descripcionAyuda" = $3,
           "grafoAyuda" = $4
       WHERE "codigo" = $1`,
      role.codigo,
      role.nombre,
      role.descripcion,
      JSON.stringify({ grupo: role.grupo, orden: role.orden })
    );
  }

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "rolRecetaSugerido" = CASE UPPER(TRIM(COALESCE(m."rolRecetaSugerido", '')))
      WHEN 'PRIMER' THEN 'IMPRIMANTE'
      WHEN 'JOINT_SEAL' THEN 'SELLADOR_JUNTAS'
      WHEN 'JOINTSEAL' THEN 'SELLADOR_JUNTAS'
      WHEN 'BASE_COAT' THEN 'CAPA_BASE'
      WHEN 'BASECOAT' THEN 'CAPA_BASE'
      WHEN 'WEAR_COAT' THEN 'CAPA_MEDIA'
      WHEN 'WEARCOAT' THEN 'CAPA_MEDIA'
      WHEN 'CAPA_DESGASTE' THEN 'CAPA_MEDIA'
      WHEN 'TOP_COAT' THEN 'CAPA_FINAL'
      WHEN 'TOPCOAT' THEN 'CAPA_FINAL'
      WHEN 'BROADCAST' THEN 'ESPOLVOREO'
      ELSE m."rolRecetaSugerido"
    END
    WHERE UPPER(TRIM(COALESCE(m."rolRecetaSugerido", ''))) IN (
      'PRIMER', 'JOINT_SEAL', 'JOINTSEAL',
      'BASE_COAT', 'BASECOAT',
      'WEAR_COAT', 'WEARCOAT',
      'CAPA_DESGASTE',
      'TOP_COAT', 'TOPCOAT',
      'BROADCAST'
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "rolRecetaSugerido" = CASE
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(PRIMER|IMPRIM)' THEN 'IMPRIMANTE'
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(JOINT|JUNTA|SELLADOR)' THEN 'SELLADOR_JUNTAS'
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(BASE[ _-]?COAT|CAPA[ _-]?BASE)' THEN 'CAPA_BASE'
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(WEAR[ _-]?COAT|DESGASTE|RODADURA|CAPA[ _-]?MEDIA)' THEN 'CAPA_MEDIA'
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(TOP[ _-]?COAT|CAPA[ _-]?FINAL|ACABADO[ _-]?FINAL)' THEN 'CAPA_FINAL'
      WHEN UPPER(CONCAT_WS(' ', COALESCE(m."nombre", ''), COALESCE(m."categoria", ''), COALESCE(m."familiaTecnica", ''), COALESCE(m."subfamiliaTecnica", ''))) ~ '(BROADCAST|ESPOLV|ESPARCID|CHIP|CUARZO|SILICE)' THEN 'ESPOLVOREO'
      ELSE m."rolRecetaSugerido"
    END
    WHERE TRIM(COALESCE(m."rolRecetaSugerido", '')) = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    INSERT INTO "MaterialCategoria" ("id", "nombre")
    SELECT DISTINCT
      'cat-' || md5(UPPER(TRIM("categoria"))) AS id,
      UPPER(TRIM("categoria")) AS nombre
    FROM "Material"
    WHERE TRIM(COALESCE("categoria", '')) <> ''
    ON CONFLICT ("nombre") DO NOTHING;
  `);

  await (prisma as any).$executeRawUnsafe(`
    WITH families AS (
      SELECT DISTINCT UPPER(TRIM("familiaTecnica")) AS nombre
      FROM "Material"
      WHERE TRIM(COALESCE("familiaTecnica", '')) <> ''
    ),
    ranked_category AS (
      SELECT
        UPPER(TRIM(m."familiaTecnica")) AS family_name,
        UPPER(TRIM(m."categoria")) AS category_name,
        COUNT(*) AS uses,
        ROW_NUMBER() OVER (
          PARTITION BY UPPER(TRIM(m."familiaTecnica"))
          ORDER BY COUNT(*) DESC, UPPER(TRIM(m."categoria")) ASC
        ) AS rn
      FROM "Material" m
      WHERE TRIM(COALESCE(m."familiaTecnica", '')) <> ''
        AND TRIM(COALESCE(m."categoria", '')) <> ''
      GROUP BY UPPER(TRIM(m."familiaTecnica")), UPPER(TRIM(m."categoria"))
    )
    INSERT INTO "MaterialFamiliaTecnica" ("id", "nombre", "categoriaId")
    SELECT
      'fam-' || md5(f.nombre) AS id,
      f.nombre,
      c."id" AS "categoriaId"
    FROM families f
    LEFT JOIN ranked_category rc ON rc.family_name = f.nombre AND rc.rn = 1
    LEFT JOIN "MaterialCategoria" c ON c."nombre" = rc.category_name
    ON CONFLICT ("nombre") DO UPDATE
    SET "categoriaId" = COALESCE(EXCLUDED."categoriaId", "MaterialFamiliaTecnica"."categoriaId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    WITH subfamilies AS (
      SELECT DISTINCT UPPER(TRIM("subfamiliaTecnica")) AS nombre
      FROM "Material"
      WHERE TRIM(COALESCE("subfamiliaTecnica", '')) <> ''
    ),
    ranked_family AS (
      SELECT
        UPPER(TRIM(m."subfamiliaTecnica")) AS subfamily_name,
        UPPER(TRIM(m."familiaTecnica")) AS family_name,
        COUNT(*) AS uses,
        ROW_NUMBER() OVER (
          PARTITION BY UPPER(TRIM(m."subfamiliaTecnica"))
          ORDER BY COUNT(*) DESC, UPPER(TRIM(m."familiaTecnica")) ASC
        ) AS rn
      FROM "Material" m
      WHERE TRIM(COALESCE(m."subfamiliaTecnica", '')) <> ''
        AND TRIM(COALESCE(m."familiaTecnica", '')) <> ''
      GROUP BY UPPER(TRIM(m."subfamiliaTecnica")), UPPER(TRIM(m."familiaTecnica"))
    )
    INSERT INTO "MaterialSubfamiliaTecnica" ("id", "nombre", "familiaId")
    SELECT
      'subfam-' || md5(s.nombre) AS id,
      s.nombre,
      f."id" AS "familiaId"
    FROM subfamilies s
    LEFT JOIN ranked_family rf ON rf.subfamily_name = s.nombre AND rf.rn = 1
    LEFT JOIN "MaterialFamiliaTecnica" f ON f."nombre" = rf.family_name
    ON CONFLICT ("nombre") DO UPDATE
    SET "familiaId" = COALESCE(EXCLUDED."familiaId", "MaterialSubfamiliaTecnica"."familiaId");
  `);

  await (prisma as any).$executeRawUnsafe(`
    INSERT INTO "MaterialRolReceta" ("id", "codigo", "nombre")
    SELECT DISTINCT
      'rol-' || md5(UPPER(TRIM("rolRecetaSugerido"))) AS id,
      UPPER(TRIM("rolRecetaSugerido")) AS codigo,
      UPPER(TRIM("rolRecetaSugerido")) AS nombre
    FROM "Material"
    WHERE TRIM(COALESCE("rolRecetaSugerido", '')) <> ''
    ON CONFLICT ("codigo") DO NOTHING;
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET
      "categoriaId" = c."id",
      "categoria" = c."nombre"
    FROM "MaterialCategoria" c
    WHERE UPPER(TRIM(COALESCE(m."categoria", ''))) = c."nombre"
      AND (m."categoriaId" IS DISTINCT FROM c."id" OR m."categoria" IS DISTINCT FROM c."nombre");
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET
      "familiaTecnicaId" = f."id",
      "familiaTecnica" = f."nombre"
    FROM "MaterialFamiliaTecnica" f
    WHERE UPPER(TRIM(COALESCE(m."familiaTecnica", ''))) = f."nombre"
      AND (m."familiaTecnicaId" IS DISTINCT FROM f."id" OR m."familiaTecnica" IS DISTINCT FROM f."nombre");
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET
      "subfamiliaTecnicaId" = s."id",
      "subfamiliaTecnica" = s."nombre"
    FROM "MaterialSubfamiliaTecnica" s
    WHERE UPPER(TRIM(COALESCE(m."subfamiliaTecnica", ''))) = s."nombre"
      AND (m."subfamiliaTecnicaId" IS DISTINCT FROM s."id" OR m."subfamiliaTecnica" IS DISTINCT FROM s."nombre");
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET
      "rolRecetaSugeridoId" = r."id",
      "rolRecetaSugerido" = r."codigo"
    FROM "MaterialRolReceta" r
    WHERE UPPER(TRIM(COALESCE(m."rolRecetaSugerido", ''))) = r."codigo"
      AND (m."rolRecetaSugeridoId" IS DISTINCT FROM r."id" OR m."rolRecetaSugerido" IS DISTINCT FROM r."codigo");
  `);

  await (prisma as any).$executeRawUnsafe(`
    DELETE FROM "MaterialRolReceta" r
    WHERE r."codigo" IN (
      'PRIMER', 'JOINT_SEAL', 'JOINTSEAL',
      'BASE_COAT', 'BASECOAT',
      'WEAR_COAT', 'WEARCOAT',
      'CAPA_DESGASTE',
      'TOP_COAT', 'TOPCOAT',
      'BROADCAST'
    )
      AND NOT EXISTS (
        SELECT 1 FROM "Material" m
        WHERE m."rolRecetaSugeridoId" = r."id"
      );
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "categoria" = c."nombre"
    FROM "MaterialCategoria" c
    WHERE m."categoriaId" = c."id"
      AND TRIM(COALESCE(m."categoria", '')) = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "familiaTecnica" = f."nombre"
    FROM "MaterialFamiliaTecnica" f
    WHERE m."familiaTecnicaId" = f."id"
      AND TRIM(COALESCE(m."familiaTecnica", '')) = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "subfamiliaTecnica" = s."nombre"
    FROM "MaterialSubfamiliaTecnica" s
    WHERE m."subfamiliaTecnicaId" = s."id"
      AND TRIM(COALESCE(m."subfamiliaTecnica", '')) = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "Material" m
    SET "rolRecetaSugerido" = r."codigo"
    FROM "MaterialRolReceta" r
    WHERE m."rolRecetaSugeridoId" = r."id"
      AND TRIM(COALESCE(m."rolRecetaSugerido", '')) = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "MaterialCategoria"
    SET "descripcionAyuda" = CONCAT('Categoría técnica para agrupar insumos del tipo ', "nombre", '.')
    WHERE COALESCE(TRIM("descripcionAyuda"), '') = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "MaterialFamiliaTecnica"
    SET "descripcionAyuda" = CONCAT('Familia técnica ', "nombre", ' para organizar materiales de comportamiento similar.')
    WHERE COALESCE(TRIM("descripcionAyuda"), '') = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "MaterialSubfamiliaTecnica"
    SET "descripcionAyuda" = CONCAT('Subfamilia técnica ', "nombre", ' para especificar una clasificación más fina del material.')
    WHERE COALESCE(TRIM("descripcionAyuda"), '') = '';
  `);

  await (prisma as any).$executeRawUnsafe(`
    UPDATE "MaterialRolReceta"
    SET "descripcionAyuda" = CONCAT('Rol de receta ', "codigo", ' en el cálculo y composición del sistema.')
    WHERE COALESCE(TRIM("descripcionAyuda"), '') = '';
  `);
}

async function ensureMaterialBrandCatalog() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MaterialMarca" (
      "id" TEXT PRIMARY KEY,
      "nombre" TEXT NOT NULL UNIQUE,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    INSERT INTO "MaterialMarca" ("id", "nombre")
    SELECT CONCAT('marca-', md5(UPPER(TRIM(m."marca")))), UPPER(TRIM(m."marca"))
    FROM "Material" m
    WHERE COALESCE(TRIM(m."marca"), '') <> ''
    ON CONFLICT ("nombre") DO NOTHING;
  `);
}

async function ensureStandaloneBudgetModule() {
  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "PresupuestoStandalone" (
      "id" TEXT PRIMARY KEY,
      "codigo" TEXT NOT NULL UNIQUE,
      "nombre" TEXT NOT NULL,
      "proyectoId" TEXT,
      "moneda" TEXT NOT NULL DEFAULT 'USD',
      "aplicaIva" BOOLEAN NOT NULL DEFAULT true,
      "ivaPct" DOUBLE PRECISION NOT NULL DEFAULT 16,
      "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "descuentoTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "ivaMonto" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "observaciones" TEXT,
      "estado" TEXT NOT NULL DEFAULT 'BORRADOR',
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "actualizadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "PresupuestoStandalone_proyectoId_fkey"
        FOREIGN KEY ("proyectoId") REFERENCES "Proyecto"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "PresupuestoStandalone_proyectoId_idx"
    ON "PresupuestoStandalone" ("proyectoId");
  `);

  // Ensure a sequence and numeric correlativo column for sequential budget numbers
  await (prisma as any).$executeRawUnsafe(`
    CREATE SEQUENCE IF NOT EXISTS presupuesto_standalone_correlativo_seq START 1;
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "PresupuestoStandalone" ADD COLUMN IF NOT EXISTS "correlativo" INTEGER;
  `);

  // Populate existing rows (if any) with sequence values and ensure sequence is positioned after max
  await (prisma as any).$executeRawUnsafe(`
    UPDATE "PresupuestoStandalone" SET "correlativo" = nextval('presupuesto_standalone_correlativo_seq') WHERE "correlativo" IS NULL;
  `);

  await (prisma as any).$executeRawUnsafe(`
    SELECT setval('presupuesto_standalone_correlativo_seq', (SELECT COALESCE(MAX("correlativo"), 0) FROM "PresupuestoStandalone") + 1, false);
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "PresupuestoStandalone_correlativo_idx" ON "PresupuestoStandalone" ("correlativo");
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "PresupuestoStandaloneItem" (
      "id" TEXT PRIMARY KEY,
      "presupuestoId" TEXT NOT NULL,
      "tipoItem" TEXT NOT NULL DEFAULT 'MATERIAL',
      "materialId" TEXT,
      "nombreMaterial" TEXT NOT NULL,
      "categoria" TEXT,
      "unidad" TEXT,
      "cantidad" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "precioUnitarioBase" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "descuentoPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "precioUnitarioFinal" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "importe" DOUBLE PRECISION NOT NULL DEFAULT 0,
      "orden" INTEGER NOT NULL DEFAULT 0,
      "creadoEn" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT "PresupuestoStandaloneItem_presupuestoId_fkey"
        FOREIGN KEY ("presupuestoId") REFERENCES "PresupuestoStandalone"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);

  await (prisma as any).$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "PresupuestoStandaloneItem_presupuestoId_idx"
    ON "PresupuestoStandaloneItem" ("presupuestoId", "orden");
  `);

  await (prisma as any).$executeRawUnsafe(`
    ALTER TABLE "PresupuestoStandaloneItem"
    ADD COLUMN IF NOT EXISTS "tipoItem" TEXT NOT NULL DEFAULT 'MATERIAL';
  `);
}

function normalizeLevel(value: any): string {
  return String(value || "").trim().toUpperCase();
}

function mapTrafficLevel(value: string): number {
  const v = normalizeLevel(value);
  if (["PESADO", "VEHICULAR", "ALTO"].includes(v)) return 3;
  if (["MEDIO", "MODERADO"].includes(v)) return 2;
  if (["LIVIANO", "BAJO"].includes(v)) return 1;
  return 0;
}

function mapExposureLevel(value: string): number {
  const v = normalizeLevel(value);
  if (v === "ALTA") return 3;
  if (v === "MEDIA") return 2;
  if (v === "BAJA") return 1;
  return 0;
}

function evalRuleCondition(condition: any, diagnostico: Record<string, any>): boolean {
  if (!condition || typeof condition !== "object") return false;
  const field = String(condition.field || "").trim();
  const op = String(condition.op || "eq").trim().toLowerCase();
  const expected = condition.value;
  if (!field) return false;

  const current = diagnostico[field];

  if (op === "eq") {
    return normalizeLevel(current) === normalizeLevel(expected);
  }

  if (op === "neq") {
    return normalizeLevel(current) !== normalizeLevel(expected);
  }

  if (op === "in" && Array.isArray(expected)) {
    return expected.map((item) => normalizeLevel(item)).includes(normalizeLevel(current));
  }

  return false;
}

type ValidationSeverity = "ERROR" | "WARNING" | "INFO";

type ValidationIssue = {
  code: string;
  severity: ValidationSeverity;
  message: string;
  field?: string;
  systemId?: string;
};

function runTechnicalValidation(
  diagnosticoInput: Record<string, any>,
  sistemas: any[] = []
): {
  issues: ValidationIssue[];
  blockedSystems: string[];
  allowApu: boolean;
} {
  const issues: ValidationIssue[] = [];
  const blockedSystems = new Set<string>();

  const pushIssue = (issue: ValidationIssue) => {
    issues.push(issue);
    if (issue.severity === "ERROR" && issue.systemId) {
      blockedSystems.add(String(issue.systemId));
    }
  };

  const humedad = diagnosticoInput?.humedad !== undefined && diagnosticoInput?.humedad !== null
    ? Number(diagnosticoInput.humedad)
    : null;
  const pendiente = diagnosticoInput?.pendiente !== undefined && diagnosticoInput?.pendiente !== null
    ? Number(diagnosticoInput.pendiente)
    : null;
  const temperatura = diagnosticoInput?.temperatura !== undefined && diagnosticoInput?.temperatura !== null
    ? Number(diagnosticoInput.temperatura)
    : null;
  const espesorRaw = diagnosticoInput?.espesorMm !== undefined && diagnosticoInput?.espesorMm !== null
    ? Number(diagnosticoInput.espesorMm)
    : diagnosticoInput?.espesor !== undefined && diagnosticoInput?.espesor !== null
      ? Number(diagnosticoInput.espesor)
      : null;

  const espesorMm = espesorRaw === null
    ? null
    : Number.isFinite(espesorRaw)
      ? (espesorRaw > 0 && espesorRaw <= 1 ? espesorRaw * 1000 : espesorRaw)
      : null;

  if (humedad !== null && Number.isFinite(humedad)) {
    if (humedad > 8) {
      pushIssue({
        code: "HUMEDAD_CRITICA",
        severity: "ERROR",
        field: "humedad",
        message: `Humedad del sustrato (${humedad}%) supera maximo permitido (8%)`,
      });
    } else if (humedad > 6) {
      pushIssue({
        code: "HUMEDAD_ALTA",
        severity: "WARNING",
        field: "humedad",
        message: `Humedad del sustrato (${humedad}%) en rango de riesgo (6-8%)`,
      });
    } else {
      pushIssue({
        code: "HUMEDAD_OK",
        severity: "INFO",
        field: "humedad",
        message: `Humedad del sustrato (${humedad}%) en rango aceptable`,
      });
    }
  }

  if (pendiente !== null && Number.isFinite(pendiente)) {
    if (pendiente < 1) {
      pushIssue({
        code: "PENDIENTE_INSUFICIENTE",
        severity: "ERROR",
        field: "pendiente",
        message: `Pendiente (${pendiente}%) menor al minimo tecnico (1%)`,
      });
    } else if (pendiente < 2) {
      pushIssue({
        code: "PENDIENTE_MINIMA",
        severity: "WARNING",
        field: "pendiente",
        message: `Pendiente (${pendiente}%) en umbral minimo; revisar drenaje`,
      });
    }
  }

  if (temperatura !== null && Number.isFinite(temperatura)) {
    if (temperatura < 5 || temperatura > 40) {
      pushIssue({
        code: "TEMPERATURA_FUERA_RANGO",
        severity: "ERROR",
        field: "temperatura",
        message: `Temperatura de aplicacion (${temperatura}C) fuera de rango 5-40C`,
      });
    } else if (temperatura < 10 || temperatura > 35) {
      pushIssue({
        code: "TEMPERATURA_RIESGO",
        severity: "WARNING",
        field: "temperatura",
        message: `Temperatura de aplicacion (${temperatura}C) en zona de riesgo`,
      });
    }
  }

  if (espesorMm !== null && Number.isFinite(espesorMm)) {
    if (espesorMm < 2) {
      pushIssue({
        code: "ESPESOR_INSUFICIENTE",
        severity: "ERROR",
        field: "espesorMm",
        message: `Espesor (${espesorMm}mm) menor al minimo tecnico (2mm)`,
      });
    } else if (espesorMm < 3) {
      pushIssue({
        code: "ESPESOR_MINIMO",
        severity: "WARNING",
        field: "espesorMm",
        message: `Espesor (${espesorMm}mm) en umbral minimo recomendado`,
      });
    }
  }

  const reqTraffic = mapTrafficLevel(diagnosticoInput?.trafico);
  const reqUV = mapExposureLevel(diagnosticoInput?.exposicionUV);
  const reqQuimica = mapExposureLevel(diagnosticoInput?.exposicionQuimica);
  const reqAgua = mapExposureLevel(diagnosticoInput?.exposicionAgua);

  for (const sistema of Array.isArray(sistemas) ? sistemas : []) {
    const systemId = String(sistema?.id || "");
    if (!systemId) continue;

    const systemTraffic = mapTrafficLevel(sistema?.nivelTrafico);
    const systemUV = mapExposureLevel(sistema?.exposicionUV);
    const systemQuimica = mapExposureLevel(sistema?.exposicionQuimica);
    const systemAgua = mapExposureLevel(sistema?.exposicionAgua);

    if (reqTraffic > 0 && systemTraffic > 0 && systemTraffic < reqTraffic) {
      pushIssue({
        code: "INCOMPAT_TRAFFICO",
        severity: "ERROR",
        field: "trafico",
        systemId,
        message: `Sistema '${sistema?.nombre || systemId}' no cumple nivel de trafico requerido`,
      });
    }

    if (reqUV > 0 && systemUV > 0 && systemUV < reqUV) {
      pushIssue({
        code: "INCOMPAT_UV",
        severity: "ERROR",
        field: "exposicionUV",
        systemId,
        message: `Sistema '${sistema?.nombre || systemId}' no cumple exposicion UV requerida`,
      });
    }

    if (reqQuimica > 0 && systemQuimica > 0 && systemQuimica < reqQuimica) {
      pushIssue({
        code: "INCOMPAT_QUIMICA",
        severity: "ERROR",
        field: "exposicionQuimica",
        systemId,
        message: `Sistema '${sistema?.nombre || systemId}' no cumple exposicion quimica requerida`,
      });
    }

    if (reqAgua > 0 && systemAgua > 0 && systemAgua < reqAgua) {
      pushIssue({
        code: "INCOMPAT_AGUA",
        severity: "ERROR",
        field: "exposicionAgua",
        systemId,
        message: `Sistema '${sistema?.nombre || systemId}' no cumple exposicion al agua requerida`,
      });
    }
  }

  const allowApu = !issues.some((item) => item.severity === "ERROR" && !item.systemId);

  return {
    issues,
    blockedSystems: Array.from(blockedSystems),
    allowApu,
  };
}

function normalizeText(value: any): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

function isToxementMaterial(material: any): boolean {
  return normalizeText(material?.marca).includes("TOXEMENT");
}

function safeNumber(value: any, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function inferHeuristicUnitPrice(material: any): number {
  const name = normalizeText(material?.nombre);
  const category = normalizeText(material?.categoria);

  if (name.includes("CEMENTO")) return 9;
  if (name.includes("ARENA") || name.includes("PIEDRA")) return 30;
  if (name.includes("PLASTOL") || name.includes("ADITIVO") || name.includes("TOXEMENT 1A")) return 35;
  if (name.includes("VULKEM")) return 120;
  if (name.includes("AQUAZERO")) return 150;
  if (name.includes("EUCOPLUS") || name.includes("EUCOPROOF") || name.includes("EUCO")) return 110;
  if (name.includes("PRIMER") || name.includes("EPOTOC")) return 95;
  if (name.includes("SELLADOR")) return 45;
  if (category.includes("IMPER")) return 95;
  return 25;
}

function resolveMaterialUnitPrice(material: any): number {
  if (material && material.unitPrice !== undefined && material.unitPrice !== null) {
    const direct = safeNumber(material.unitPrice, 0);
    if (direct > 0) return direct;
  }

  const suministros = Array.isArray(material?.distribuidores) ? material.distribuidores : [];
  const precios = suministros
    .map((item: any) => safeNumber(item?.precioCompraUSD, NaN))
    .filter((n: number) => Number.isFinite(n) && n > 0);

  if (precios.length > 0) {
    return Math.min(...precios);
  }

  const fallback = safeNumber(material?.precioCosto, 0);
  if (fallback > 0) return fallback;

  const referencial = safeNumber(material?.precioReferencial, 0);
  if (referencial > 0) return referencial;

  return inferHeuristicUnitPrice(material);
}

function evaluateExpressionWithScope(expression: string, scope: Record<string, number>): number {
  const formula = String(expression || "ResultadoBase").trim() || "ResultadoBase";
  try {
    const fn = new Function("scope", `with (scope) { return (${formula}); }`);
    const value = Number(fn(scope));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

async function getSystemLayers(sistemaId: string) {
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT sc."id", sc."sistemaConstructivoId", sc."orden", sc."codigo", sc."nombre", sc."descripcion", sc."funcionTecnicaId", sc."formulaConsumo", sc."unidadResultado", sc."obligatoria",
            ft."nombre" AS "funcionTecnicaNombre"
     FROM "SistemaCapa" sc
     LEFT JOIN "FuncionTecnica" ft ON ft."id" = sc."funcionTecnicaId"
     WHERE sc."sistemaConstructivoId" = $1
     ORDER BY sc."orden" ASC`,
    sistemaId
  );

  return rows.map((row: any) => ({
    id: String(row.id),
    sistemaConstructivoId: String(row.sistemaConstructivoId),
    orden: Number(row.orden || 0),
    codigo: row.codigo || null,
    nombre: row.nombre || null,
    descripcion: row.descripcion || null,
    funcionTecnicaId: row.funcionTecnicaId || null,
    funcionTecnicaNombre: row.funcionTecnicaNombre || null,
    formulaConsumo: row.formulaConsumo || "ResultadoBase",
    unidadResultado: row.unidadResultado || "m2",
    obligatoria: Boolean(row.obligatoria),
  }));
}

function parseJsonSafe(value: any): any {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
}

function toOriginLabel(source: string): string {
  const normalized = String(source || "").toUpperCase();
  if (normalized === "EXPERTO") return "Motor Experto";
  if (normalized === "TEMPLATE") return "Plantilla";
  if (normalized === "MANUAL") return "Manual";
  return normalized || "N/D";
}

function generateTechnicalMemoryMarkdown(data: any): string {
  const projectName = data?.project?.nombre || "Proyecto sin nombre";
  const generatedAt = data?.generatedAt || new Date().toISOString();
  const diagnostico = data?.diagnostico || null;
  const systems = Array.isArray(data?.systems) ? data.systems : [];
  const resources = Array.isArray(data?.resourceSummary) ? data.resourceSummary : [];
  const apuTotals = data?.apuSummary?.totals || {};

  const lines: string[] = [];
  lines.push(`# Memoria Tecnica y Especificacion de Proyecto: ${projectName}`);
  lines.push(`**Fecha de Generacion:** ${generatedAt}`);
  lines.push("");
  lines.push("1. Diagnostico de Condiciones");
  lines.push(`Superficie: ${diagnostico?.tipoSuperficie || "N/D"}`);
  lines.push("");
  lines.push(`Trafico Esperado: ${diagnostico?.trafico || "N/D"}`);
  lines.push("");
  lines.push(`Exposicion Ambiental: UV ${diagnostico?.exposicionUV || "N/D"}, Agua ${diagnostico?.exposicionAgua || "N/D"}`);
  lines.push("");
  lines.push("2. Sistemas Recomendados y Desglose por Capas");
  if (systems.length === 0) {
    lines.push("Sistema: No se detectaron sistemas desde trazas expertas para este proyecto.");
  } else {
    for (const system of systems) {
      lines.push("");
      lines.push(`Sistema: ${system?.nombre || system?.id || "Sistema"}`);
      const capas = Array.isArray(system?.layers) ? system.layers : [];
      if (capas.length === 0) {
        lines.push("Capa 1: Sin capas definidas en SistemaCapa");
        continue;
      }
      capas.forEach((layer: any, index: number) => {
        const reco = layer?.recommendedProduct || "Producto segun trazas expertas";
        lines.push(`Capa ${index + 1}: ${layer?.nombre || layer?.codigo || "Capa"} - ${reco}`);
      });
    }
  }
  lines.push("");
  lines.push("3. Cuadro Resumen de Consumos y Cantidades");
  lines.push("| Recurso/Producto | Cantidad | Unidad | Origen de Calculo |" );
  lines.push("|---|---|---|---|");
  if (resources.length === 0) {
    lines.push("| Sin recursos | 0 | N/D | N/D |");
  } else {
    for (const item of resources.slice(0, 30)) {
      lines.push(`| ${item?.resource || "N/D"} | ${Number(item?.cantidad || 0).toFixed(4)} | ${item?.unidad || "UND"} | ${item?.origenCalculo || "N/D"} |`);
    }
  }
  lines.push("");
  lines.push("4. Resumen de Presupuesto (APU)");
  lines.push(`Costo Total Materiales: $${Number(apuTotals?.materiales || 0).toFixed(2)}`);
  lines.push("");
  lines.push(`Costo Total Equipos: $${Number(apuTotals?.equipos || 0).toFixed(2)}`);
  lines.push("");
  lines.push(`Costo Total Mano de Obra: $${Number(apuTotals?.manoObra || 0).toFixed(2)}`);

  return lines.join("\n");
}

async function buildTechnicalMemory(projectId: string) {
  const project = await (prisma as any).proyecto.findUnique({
    where: { id: projectId },
    include: {
      espacios: {
        include: {
          tareas: {
            include: {
              template: {
                include: {
                  sistema: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!project) {
    throw new Error("Proyecto no encontrado");
  }

  const apu = await calculateProjectApuCost(projectId);

  const diagnosticos: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", "tipoSuperficie", "trafico", "exposicionUV", "exposicionAgua", "exposicionQuimica", "temperatura", "humedad", "pendiente", "creadoEn"
     FROM "Diagnostico"
     WHERE "proyectoId" = $1
     ORDER BY "creadoEn" DESC
     LIMIT 1`,
    projectId
  );

  const latestDiagnostic = diagnosticos[0] || null;

  // Diagnostico, trazas y capas expertas se consultan por SQL runtime
  const traceRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT et."id", et."tareaId", et."diagnosticoId", et."escenario", et."resumen", et."payload", et."creadoEn",
            t."nombre" AS "tareaNombre", at."sistemaId" AS "sistemaId", sc."nombre" AS "sistemaNombre"
     FROM "ExpertDecisionTrace" et
     INNER JOIN "Tarea" t ON t."id" = et."tareaId"
     INNER JOIN "Espacio" e ON e."id" = t."espacioId"
     LEFT JOIN "ActividadTemplate" at ON at."id" = t."templateId"
     LEFT JOIN "SistemaConstructivo" sc ON sc."id" = at."sistemaId"
     WHERE e."proyectoId" = $1
     ORDER BY et."creadoEn" DESC`,
    projectId
  );

  const systemsById = new Map<string, any>();
  for (const trace of traceRows) {
    const sid = String(trace?.sistemaId || "").trim();
    if (!sid) continue;
    if (!systemsById.has(sid)) {
      systemsById.set(sid, {
        id: sid,
        nombre: String(trace?.sistemaNombre || sid),
        traceIds: [],
        layers: [],
      });
    }
    const entry = systemsById.get(sid);
    entry.traceIds.push(String(trace?.id || ""));
  }

  const systems = [] as any[];
  for (const system of systemsById.values()) {
    const traceForSystem = traceRows.filter((t) => String(t?.sistemaId || "") === system.id);
    const tracesPayload = traceForSystem.map((t) => parseJsonSafe(t?.payload)).filter(Boolean);
    const productHints = tracesPayload
      .flatMap((payload: any) => {
        if (Array.isArray(payload?.lines)) return payload.lines;
        if (Array.isArray(payload?.recursos)) return payload.recursos;
        return [];
      })
      .map((line: any) => String(line?.materialNombre || line?.nombre || "").trim())
      .filter((name: string) => !!name);

    const layers = await getSystemLayers(system.id);
    const layersWithHints = layers.map((layer: any, idx: number) => ({
      ...layer,
      recommendedProduct: productHints[idx] || null,
    }));

    systems.push({
      ...system,
      traceCount: traceForSystem.length,
      latestScenario: traceForSystem[0]?.escenario || null,
      layers: layersWithHints,
    });
  }

  const assignmentRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT ar."source", ar."cantidad", ar."costoUnitario", ar."materialId", ar."equipoId", ar."consumibleId",
            m."nombre" AS "materialNombre", m."unidadComercial" AS "materialUnidad",
            e."nombre" AS "equipoNombre", c."nombre" AS "consumibleNombre"
     FROM "AsignacionRecurso" ar
     INNER JOIN "Tarea" t ON t."id" = ar."tareaId"
     INNER JOIN "Espacio" es ON es."id" = t."espacioId"
     LEFT JOIN "Material" m ON m."id" = ar."materialId"
     LEFT JOIN "Equipo" e ON e."id" = ar."equipoId"
     LEFT JOIN "Consumible" c ON c."id" = ar."consumibleId"
     WHERE es."proyectoId" = $1`,
    projectId
  );

  const resourceSummaryMap = new Map<string, any>();
  const sourceTotals = {
    EXPERTO: { count: 0, subtotal: 0 },
    MANUAL: { count: 0, subtotal: 0 },
    TEMPLATE: { count: 0, subtotal: 0 },
    OTRO: { count: 0, subtotal: 0 },
  };

  for (const row of assignmentRows) {
    const source = String(row?.source || "OTRO").toUpperCase();
    const subtotal = Number(row?.cantidad || 0) * Number(row?.costoUnitario || 0);
    const resourceName = String(row?.materialNombre || row?.equipoNombre || row?.consumibleNombre || "Recurso");
    const unidad = String(row?.materialUnidad || "UND");
    const key = `${resourceName}::${source}`;

    if (!resourceSummaryMap.has(key)) {
      resourceSummaryMap.set(key, {
        resource: resourceName,
        cantidad: 0,
        unidad,
        source,
        origenCalculo: toOriginLabel(source),
        subtotal: 0,
      });
    }

    const rowRef = resourceSummaryMap.get(key);
    rowRef.cantidad += Number(row?.cantidad || 0);
    rowRef.subtotal += subtotal;

    if (source === "EXPERTO" || source === "MANUAL" || source === "TEMPLATE") {
      sourceTotals[source].count += 1;
      sourceTotals[source].subtotal += subtotal;
    } else {
      sourceTotals.OTRO.count += 1;
      sourceTotals.OTRO.subtotal += subtotal;
    }
  }

  const resourceSummary = Array.from(resourceSummaryMap.values())
    .sort((a: any, b: any) => Number(b.subtotal || 0) - Number(a.subtotal || 0));

  const expertDecisions = traceRows.map((trace: any) => ({
    id: String(trace?.id || ""),
    tareaId: String(trace?.tareaId || ""),
    tareaNombre: trace?.tareaNombre || null,
    sistemaId: trace?.sistemaId || null,
    sistemaNombre: trace?.sistemaNombre || null,
    diagnosticoId: trace?.diagnosticoId || null,
    escenario: trace?.escenario || null,
    resumen: trace?.resumen || null,
    payload: parseJsonSafe(trace?.payload),
    creadoEn: trace?.creadoEn || null,
  }));

  const generatedAt = new Date().toISOString();
  const report = {
    generatedAt,
    project: {
      id: String(project.id),
      nombre: String(project.nombre),
      cliente: String(project.cliente || "N/D"),
      fecha: project?.creadoEn || null,
    },
    diagnostico: latestDiagnostic,
    expertDecisions,
    systems,
    apuSummary: {
      totals: {
        materiales: Number(apu?.totalesPorTipo?.materiales || 0),
        consumibles: Number(apu?.totalesPorTipo?.consumibles || 0),
        equipos: Number(apu?.totalesPorTipo?.equipos || 0),
        manoObra: Number(apu?.totalesPorTipo?.manoObra || 0),
        totalProyecto: Number(apu?.totalProyecto || 0),
      },
      bySource: sourceTotals,
    },
    resourceSummary,
  };

  const markdown = generateTechnicalMemoryMarkdown(report);

  return {
    ...report,
    markdown,
  };
}

function sortByPremiumPolicy(candidates: any[]): any[] {
  return [...candidates].sort((a: any, b: any) => {
    const aTox = isToxementMaterial(a) ? 0 : 1;
    const bTox = isToxementMaterial(b) ? 0 : 1;
    if (aTox !== bTox) return aTox - bTox;

    const aPriority = safeNumber(a?.prioridadProveedor, 99);
    const bPriority = safeNumber(b?.prioridadProveedor, 99);
    if (aPriority !== bPriority) return aPriority - bPriority;

    return resolveMaterialUnitPrice(a) - resolveMaterialUnitPrice(b);
  });
}

function sortByBalancePolicy(candidates: any[]): any[] {
  const withMeta = candidates.map((item: any) => ({
    item,
    price: resolveMaterialUnitPrice(item),
    priority: safeNumber(item?.prioridadProveedor, 99),
  }));

  const prices = withMeta.map((x) => x.price).filter((n) => Number.isFinite(n) && n > 0);
  const minPrice = prices.length > 0 ? Math.min(...prices) : 0;

  return withMeta
    .sort((a, b) => {
      const aPriceScore = minPrice > 0 ? a.price / minPrice : 1;
      const bPriceScore = minPrice > 0 ? b.price / minPrice : 1;
      const aPriorityScore = Math.max(1, a.priority);
      const bPriorityScore = Math.max(1, b.priority);

      // Balanceado: prioriza proveedor, pero pondera costo.
      const aScore = aPriorityScore * 0.65 + aPriceScore * 0.35;
      const bScore = bPriorityScore * 0.65 + bPriceScore * 0.35;
      if (aScore !== bScore) return aScore - bScore;
      return a.price - b.price;
    })
    .map((x) => x.item);
}

function sortByEconomicPolicy(candidates: any[]): any[] {
  return [...candidates].sort((a: any, b: any) => {
    return resolveMaterialUnitPrice(a) - resolveMaterialUnitPrice(b);
  });
}

function matchRequirementToMaterial(requirement: any, material: any): boolean {
  if (!material || material?.activo === false || material?.marcadoParaBorrar === true) return false;

  const reqMaterialId = String(requirement?.materialId || "").trim();
  if (reqMaterialId) {
    return String(material?.id || "") === reqMaterialId;
  }

  const reqMaterialTecnicoId = String(requirement?.materialTecnicoId || "").trim();
  if (reqMaterialTecnicoId) {
    return String(material?.materialTecnicoId || "") === reqMaterialTecnicoId;
  }

  const reqCategoria = normalizeText(requirement?.categoria);
  if (reqCategoria) {
    return normalizeText(material?.categoria) === reqCategoria;
  }

  const reqNombre = normalizeText(requirement?.nombre);
  if (reqNombre) {
    return normalizeText(material?.nombre).includes(reqNombre);
  }

  return false;
}

async function validateTemplateSupplyMaterialsAvailable(supplies: any[]) {
  const rows = Array.isArray(supplies) ? supplies.filter((item: any) => !!item?.materialId) : [];
  const uniqueMaterialIds = Array.from(
    new Set(rows.map((item: any) => String(item.materialId).trim()).filter((id: string) => !!id))
  );

  if (uniqueMaterialIds.length === 0) return;

  const materials = await (prisma as any).material.findMany({
    where: { id: { in: uniqueMaterialIds as any } },
    select: {
      id: true,
      nombre: true,
      activo: true,
      marcadoParaBorrar: true,
    },
  });

  const byId = new Map<string, any>();
  for (const item of materials) {
    byId.set(String(item.id), item);
  }

  for (const materialId of uniqueMaterialIds) {
    const material = byId.get(materialId);
    if (!material) {
      throw new Error(`Insumo inválido en plantilla: material inexistente (${materialId}).`);
    }

    if (material?.activo === false || material?.marcadoParaBorrar === true) {
      throw new Error(
        `Insumo bloqueado en plantilla: ${material?.nombre || materialId} está marcado para borrar/inactivo y no puede usarse.`
      );
    }
  }
}

function resolveCommercialSelectionForScenario(
  scenario: "PREMIUM" | "BALANCEADO" | "ECONOMICO",
  requirement: any,
  allMaterials: any[]
) {
  const candidates = allMaterials.filter((material) => matchRequirementToMaterial(requirement, material));

  if (candidates.length === 0) {
    return {
      selected: null,
      alternatives: [],
      trace: [`Sin candidatos para requerimiento '${requirement?.nombre || requirement?.materialTecnicoId || requirement?.materialId || "desconocido"}'`],
    };
  }

  let ordered: any[] = [];
  const trace: string[] = [];

  if (scenario === "PREMIUM") {
    const toxOnly = candidates.filter((item) => isToxementMaterial(item));
    if (toxOnly.length > 0) {
      ordered = sortByPremiumPolicy(toxOnly);
      trace.push("Premium: seleccion solo Toxement disponible");
    } else {
      ordered = sortByPremiumPolicy(candidates);
      trace.push("Premium: fallback por ausencia de Toxement (prioridadProveedor + costo)");
    }
  } else if (scenario === "BALANCEADO") {
    ordered = sortByBalancePolicy(candidates);
    trace.push("Balanceado: score ponderado prioridadProveedor(65%) + costo(35%)");
  } else {
    ordered = sortByEconomicPolicy(candidates);
    trace.push("Economico: menor costo unitario compatible");
  }

  const selected = ordered[0] || null;
  const alternatives = ordered.slice(1, 4);

  return { selected, alternatives, trace };
}

async function getTemplateTools(templateId: string) {
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT th."id", th."templateId", th."equipoId", th."formulaConsumo",
            e."id" AS "equipo_id", e."codigo", e."nombre", e."categoria", e."tarifaDiaria", e."costoDia", e."tipoPertenencia", e."descripcion"
     FROM "TemplateHerramienta" th
     JOIN "Equipo" e ON e."id" = th."equipoId"
     WHERE th."templateId" = $1
     ORDER BY e."nombre" ASC`,
    templateId
  );

  return rows.map((row: any) => ({
    id: String(row.id),
    templateId: String(row.templateId),
    equipoId: String(row.equipoId),
    formulaConsumo: String(row.formulaConsumo || "1"),
    equipo: {
      id: String(row.equipo_id),
      codigo: row.codigo || null,
      nombre: row.nombre || null,
      categoria: row.categoria || null,
      tarifaDiaria: Number(row?.tarifaDiaria ?? row?.costoDia ?? 0),
      costoDia: Number(row?.costoDia ?? row?.tarifaDiaria ?? 0),
      tipoPertenencia: row.tipoPertenencia || null,
      descripcion: row.descripcion || null,
    },
  }));
}

async function replaceTemplateTools(templateId: string, herramientasMinimas: any[]) {
  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "TemplateHerramienta" WHERE "templateId" = $1`,
    templateId
  );

  const tools = Array.isArray(herramientasMinimas) ? herramientasMinimas : [];

  for (const tool of tools) {
    const equipoId = String(tool?.equipoId || "").trim();
    if (!equipoId) continue;

    const formulaConsumo = String(tool?.formulaConsumo || "1").trim() || "1";

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "TemplateHerramienta" ("id", "templateId", "equipoId", "formulaConsumo")
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("templateId", "equipoId")
       DO UPDATE SET "formulaConsumo" = EXCLUDED."formulaConsumo"`,
      randomUUID(),
      templateId,
      equipoId,
      formulaConsumo
    );
  }
}

async function getTemplatePersonal(templateId: string) {
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT tp."id", tp."templateId", tp."equipo", tp."nivel", tp."cantidad"
     FROM "TemplatePersonalRequerido" tp
     WHERE tp."templateId" = $1
     ORDER BY tp."equipo" ASC, tp."nivel" ASC`,
    templateId
  );

  return rows.map((row: any) => ({
    id: String(row.id),
    templateId: String(row.templateId),
    equipo: String(row.equipo || '').toUpperCase(),
    nivel: String(row.nivel || '').toUpperCase(),
    cantidad: Math.max(1, Number(row?.cantidad ?? 1)),
  }));
}

async function replaceTemplatePersonal(templateId: string, personalRequerido: any[]) {
  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "TemplatePersonalRequerido" WHERE "templateId" = $1`,
    templateId
  );

  const rows = Array.isArray(personalRequerido) ? personalRequerido : [];

  for (const row of rows) {
    const equipo = String(row?.equipo || "").trim().toUpperCase();
    const nivel = String(row?.nivel || "").trim().toUpperCase();
    if (!equipo || !nivel) continue;

    const cantidad = Math.max(1, Math.floor(Number(row?.cantidad || 1)));

    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "TemplatePersonalRequerido" ("id", "templateId", "equipo", "nivel", "cantidad")
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT ("templateId", "equipo", "nivel")
       DO UPDATE SET "cantidad" = EXCLUDED."cantidad"`,
      randomUUID(),
      templateId,
      equipo,
      nivel,
      cantidad
    );
  }
}

function normalizeTemplateForUi(template: any) {
  if (!template) return template;

  const materiales = Array.isArray(template.insumosDinamicos)
    ? template.insumosDinamicos
      .map((item: any) => item?.material)
      .filter(Boolean)
    : [];

  const equiposDirectos = template.equipo ? [template.equipo] : [];
  const equiposDesdeHerramientas = Array.isArray(template.herramientasMinimas)
    ? template.herramientasMinimas
      .map((item: any) => item?.equipo)
      .filter(Boolean)
    : [];

  const equipos = [...equiposDirectos, ...equiposDesdeHerramientas].reduce((acc: any[], current: any) => {
    if (!current?.id) return acc;
    if (acc.some((item: any) => item?.id === current.id)) return acc;
    acc.push(current);
    return acc;
  }, []);
  const consumibles = template.consumible ? [template.consumible] : [];

  return {
    ...template,
    unidadResultado: template?.unidadResultado || inferTemplateResultUnit(template?.arquetipo),
    materiales,
    equipos,
    consumibles,
  };
}

async function getLatestTemplateVersionId(templateRootId: string): Promise<string | null> {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id"
       FROM "ActividadTemplateVersion"
       WHERE "templateRootId" = $1
       ORDER BY "version" DESC
       LIMIT 1`,
      templateRootId
    );
    return rows[0]?.id ? String(rows[0].id) : null;
  } catch {
    return null;
  }
}

async function createTemplateVersionIfEnabled(
  templateRootId: string,
  payload: {
    nombre: string;
    descripcion?: string | null;
    categoria?: string | null;
    arquetipo?: string | null;
    formulaBase?: string | null;
    variableVinculada?: string | null;
    parametros?: Record<string, unknown>;
    creadoPor?: string | null;
  }
) {
  try {
    const maxRow: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COALESCE(MAX("version"), 0) AS max_version
       FROM "ActividadTemplateVersion"
       WHERE "templateRootId" = $1`,
      templateRootId
    );

    const nextVersion = Number(maxRow[0]?.max_version || 0) + 1;

    const inserted: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "ActividadTemplateVersion"
         ("templateRootId", "version", "estado", "nombre", "descripcion", "categoria", "arquetipo", "variableVinculada", "formulaBase", "parametros", "creadoPor")
       VALUES
         ($1, $2, 'ACTIVA', $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
       RETURNING "id", "version"`,
      templateRootId,
      nextVersion,
      payload.nombre,
      payload.descripcion || null,
      payload.categoria || null,
      payload.arquetipo || "AREA_PISO",
      payload.variableVinculada || payload.arquetipo || "AREA_PISO",
      payload.formulaBase || "Area",
      JSON.stringify(payload.parametros || {}),
      payload.creadoPor || null
    );

    return {
      id: String(inserted[0].id),
      version: Number(inserted[0].version),
    };
  } catch {
    return null;
  }
}

async function isProjectClosedBySpaceId(spaceId: string): Promise<boolean> {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COALESCE(p."estadoPresupuesto", 'BORRADOR') AS estado
       FROM "Espacio" e
       JOIN "Proyecto" p ON p."id" = e."proyectoId"
       WHERE e."id" = $1
       LIMIT 1`,
      spaceId
    );

    if (!rows[0]) return false;
    return String(rows[0].estado).toUpperCase() === "CERRADO";
  } catch {
    return false;
  }
}

async function resolveTaskName(
  explicitName: any,
  templateId: string | null | undefined,
  spaceId: string
): Promise<string> {
  const cleaned = (explicitName || "").toString().trim();
  if (cleaned) return cleaned;

  let templateName = "Actividad";
  let spaceName = "Unidad de Obra";

  if (templateId) {
    const template = await (prisma as any).actividadTemplate.findUnique({
      where: { id: templateId },
      select: { nombre: true },
    });
    if (template?.nombre) templateName = String(template.nombre);
  }

  const space = await (prisma as any).espacio.findUnique({
    where: { id: spaceId },
    select: { nombre: true },
  });
  if (space?.nombre) spaceName = String(space.nombre);

  return `${templateName} - ${spaceName}`;
}

function normalizeMaterialName(value: any): string {
  return (value || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTipoRendimiento(value: any): string {
  const allowed = ["M2_UNIDAD", "ML_UNIDAD", "M3_UNIDAD", "DOSIS_CEMENTO_PCT", "MANUAL"];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "M2_UNIDAD";
}

function normalizeTemplateVariableKey(value: any): string {
  return (value || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeTemplateArquetipo(value: any): string {
  const raw = (value || "").toString().trim().toUpperCase();
  const map: Record<string, string> = {
    AREA: "AREA",
    M2: "AREA",
    M2_UNIDAD: "AREA",
    SUPERFICIAL: "AREA",
    VOLUMEN: "VOLUMEN",
    M3: "VOLUMEN",
    M3_UNIDAD: "VOLUMEN",
    CUBICO: "VOLUMEN",
    LINEAL: "LINEAL",
    ML: "LINEAL",
    METRO_LINEAL: "LINEAL",
    UNIDAD: "UNIDAD",
    UNITARIO: "UNIDAD",
    GLOBAL: "GLOBAL",
    FIJO: "GLOBAL",
  };

  return map[raw] || "AREA";
}

function inferTemplateResultUnit(arquetipo: any): string {
  const normalized = normalizeTemplateArquetipo(arquetipo);
  if (normalized === "VOLUMEN") return "m3";
  if (normalized === "LINEAL") return "ml";
  if (normalized === "UNIDAD") return "und";
  if (normalized === "GLOBAL") return "und";
  return "m2";
}

function looksLikeGenericBaseFormula(formulaValue: any): boolean {
  const normalized = String(formulaValue || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/_/g, "");

  return (
    !normalized ||
    normalized === "RESULTADOBASE" ||
    normalized === "AREA" ||
    normalized === "PERIMETRO" ||
    normalized === "VOLUMEN"
  );
}

function validateTemplateSupplyMeasurementCoherence(params: {
  arquetipo: any;
  insumosDinamicos: any[];
  materialById: Map<string, any>;
}): string[] {
  const { arquetipo, insumosDinamicos, materialById } = params;
  const errors: string[] = [];
  const normalizedArquetipo = normalizeTemplateArquetipo(arquetipo);

  const supplyRows = Array.isArray(insumosDinamicos) ? insumosDinamicos : [];

  const hasCementoMaterialInTemplate = supplyRows.some((row: any) => {
    const materialId = String(row?.materialId || row?.material?.id || "").trim();
    const material = row?.material || materialById.get(materialId);
    const name = normalizeMaterialName(material?.nombre || "");
    return name.includes("cemento");
  });

  for (const row of supplyRows) {
    const materialId = String(row?.materialId || row?.material?.id || "").trim();
    if (!materialId) continue;

    const material = row?.material || materialById.get(materialId);
    if (!material) continue;

    const materialName = String(material?.nombre || materialId);
    const tipoRendimiento = normalizeTipoRendimiento(material?.tipoRendimiento);
    const rendimiento = Number(material?.rendimientoTeorico || 0);
    const formulaConsumo = String(row?.formulaConsumo || "ResultadoBase").trim() || "ResultadoBase";

    if (tipoRendimiento !== "MANUAL" && (!Number.isFinite(rendimiento) || rendimiento <= 0)) {
      errors.push(`El insumo ${materialName} requiere rendimiento teórico > 0 para tipo ${tipoRendimiento}.`);
      continue;
    }

    const isGeneric = looksLikeGenericBaseFormula(formulaConsumo);
    const tokens = extractFormulaTokens(formulaConsumo).map((token) => normalizeTemplateVariableKey(token));
    const hasVolumetricSignal =
      tokens.includes("volumen") ||
      tokens.includes("m3") ||
      tokens.includes("resultadobase") ||
      tokens.some((token) => token.includes("espesor")) ||
      tokens.includes("esp_min") ||
      tokens.includes("esp_max");

    if (tipoRendimiento === "M3_UNIDAD") {
      if (isGeneric && normalizedArquetipo !== "VOLUMEN") {
        errors.push(
          `Insumo ${materialName} (M3_UNIDAD) no es coherente con arquetipo ${normalizedArquetipo} usando fórmula genérica (${formulaConsumo}).`
        );
      } else if (!isGeneric && !hasVolumetricSignal && normalizedArquetipo !== "VOLUMEN") {
        errors.push(
          `Insumo ${materialName} (M3_UNIDAD) requiere señal volumétrica en fórmula de consumo o arquetipo VOLUMEN.`
        );
      }
    }

    if (tipoRendimiento === "DOSIS_CEMENTO_PCT") {
      const hasCementoToken = tokens.includes("cementokg") || tokens.includes("cemento_kg") || tokens.includes("cemento");
      if (!hasCementoToken && !hasCementoMaterialInTemplate) {
        errors.push(
          `Insumo ${materialName} (DOSIS_CEMENTO_PCT) requiere referencia a cemento (token CementoKg/cemento) o un insumo de cemento en la plantilla.`
        );
      }
    }
  }

  return errors;
}

async function getMaterialsSnapshotByIds(materialIds: string[]): Promise<Map<string, any>> {
  const ids = Array.from(new Set((materialIds || []).map((id) => String(id || "").trim()).filter(Boolean)));
  if (!ids.length) return new Map<string, any>();

  const rows = await (prisma as any).material.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      nombre: true,
      tipoRendimiento: true,
      rendimientoTeorico: true,
      unidadComercial: true,
      unidadMedida: true,
    },
  });

  const byId = new Map<string, any>();
  rows.forEach((row: any) => byId.set(String(row.id), row));
  return byId;
}

function extractFormulaTokens(formula: any): string[] {
  const expression = (formula || "").toString();
  const matches = expression.match(/[A-Za-z_][A-Za-z0-9_]*/g) || [];
  return Array.from(new Set(matches));
}

function parseTemplateVariablesPayload(raw: any): Array<{ id: string; key: string }> {
  if (!raw) return [];

  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item: any) => item && typeof item.id === "string" && item.id.trim())
    .map((item: any) => {
      const id = String(item.id || "").trim();
      return {
        id,
        key: normalizeTemplateVariableKey(id),
      };
    })
    .filter((item: any) => !!item.key);
}

function validateTemplateMasterFormula(params: {
  arquetipo: string;
  formulaVolumenBase: any;
  variablesJSON: any;
}): string[] {
  const { arquetipo, formulaVolumenBase, variablesJSON } = params;
  const formula = (formulaVolumenBase || "").toString().trim();
  const errors: string[] = [];

  if (!formula) {
    errors.push("La formula maestra es obligatoria.");
    return errors;
  }

  const parsedVariables = parseTemplateVariablesPayload(variablesJSON);
  const declaredVariableKeys = new Set<string>(
    parsedVariables.flatMap((variable) => [variable.id, variable.key, normalizeTemplateVariableKey(variable.id)])
  );

  const ignoredTokens = new Set([
    "Math", "PI", "E",
    "abs", "sqrt", "pow", "round", "floor", "ceil", "min", "max",
    "sin", "cos", "tan", "log", "exp",
  ]);

  const builtInTokens = new Set([
    "Area", "Perimetro", "Largo", "Ancho", "Volumen", "ResultadoBase",
    "area", "perimetro", "largo", "ancho", "volumen", "resultadobase",
  ]);

  const aliasMap: Record<string, string[]> = {
    esp_min: ["espesor_minimo", "espesor_min"],
    espesor_minimo: ["esp_min", "espesor_min"],
    espesor_min: ["esp_min", "espesor_minimo"],
    esp_max: ["espesor_maximo", "espesor_max"],
    espesor_maximo: ["esp_max", "espesor_max"],
    espesor_max: ["esp_max", "espesor_maximo"],
  };

  const isResolvedToken = (token: string): boolean => {
    if (ignoredTokens.has(token)) return true;
    if (builtInTokens.has(token)) return true;

    const normalized = normalizeTemplateVariableKey(token);
    if (!normalized) return true;
    if (builtInTokens.has(normalized)) return true;
    if (declaredVariableKeys.has(token) || declaredVariableKeys.has(normalized)) return true;

    const aliases = [...(aliasMap[token] || []), ...(aliasMap[normalized] || [])];
    for (const alias of aliases) {
      const normalizedAlias = normalizeTemplateVariableKey(alias);
      if (declaredVariableKeys.has(alias) || declaredVariableKeys.has(normalizedAlias)) return true;
    }

    return false;
  };

  const tokens = extractFormulaTokens(formula);
  const unresolved = tokens.filter((token) => !isResolvedToken(token));
  if (unresolved.length > 0) {
    errors.push(`Variables no resueltas en formula maestra: ${Array.from(new Set(unresolved)).join(", ")}.`);
  }

  const normalizedArquetipo = normalizeTemplateArquetipo(arquetipo);
  const normalizedTokens = tokens.map((token) => normalizeTemplateVariableKey(token));

  if (normalizedArquetipo === "AREA") {
    if (!normalizedTokens.includes("area")) {
      errors.push("Arquetipo AREA requiere que la formula use la variable Area.");
    }
  }

  if (normalizedArquetipo === "LINEAL") {
    if (!normalizedTokens.includes("perimetro") && !normalizedTokens.includes("largo")) {
      errors.push("Arquetipo LINEAL requiere Perimetro o Largo en la formula.");
    }
  }

  if (normalizedArquetipo === "VOLUMEN") {
    const hasVolumeSignal =
      normalizedTokens.includes("volumen") ||
      normalizedTokens.includes("area") ||
      normalizedTokens.some((token) => token.includes("espesor")) ||
      normalizedTokens.includes("esp_min") ||
      normalizedTokens.includes("esp_max");

    if (!hasVolumeSignal) {
      errors.push("Arquetipo VOLUMEN requiere una formula con volumen, area o variable de espesor.");
    }
  }

  return errors;
}

function normalizeTipoInsumo(value: any): string {
  const allowed = ["BASE", "DEPENDIENTE", "CONSUMIBLE", "HERRAMIENTA"];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "BASE";
}

function normalizeBaseQuimica(value: any): string {
  const allowed = ["EPOXICA", "CEMENTICIA", "ACUOSA", "SOLVENTE", "OTRO"];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "OTRO";
}

function normalizeFuenteCalculo(value: any): string {
  const allowed = ["GEOMETRIA_UDO", "INSUMO_PADRE", "CONSTANTE"];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "CONSTANTE";
}

function normalizeTipoCompatibilidad(value: any): string {
  const allowed = ["COMPATIBLE", "INCOMPATIBLE", "CONDICIONAL"];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "COMPATIBLE";
}

function collectMaterialTecnicoIdsFromRequest(body: any): string[] {
  const ids = new Set<string>();

  const tryAdd = (value: any) => {
    const id = String(value || "").trim();
    if (id) ids.add(id);
  };

  if (Array.isArray(body?.materialTecnicoIds)) {
    for (const item of body.materialTecnicoIds) tryAdd(item);
  }

  if (Array.isArray(body?.requirements)) {
    for (const req of body.requirements) {
      tryAdd(req?.materialTecnicoId);
    }
  }

  if (Array.isArray(body?.materiales)) {
    for (const req of body.materiales) {
      tryAdd(req?.materialTecnicoId);
    }
  }

  return Array.from(ids);
}

async function getMaterialDependencyGraph(materialTecnicoIds: string[] = []) {
  const filteredIds = Array.from(
    new Set(materialTecnicoIds.map((x) => String(x || "").trim()).filter((x) => !!x))
  );

  const whereClause = filteredIds.length
    ? `WHERE d."materialTecnicoId" = ANY($1::text[]) OR d."materialTecnicoPadreId" = ANY($1::text[])`
    : ``;

  const edgeRows: any[] = filteredIds.length
    ? await (prisma as any).$queryRawUnsafe(
        `SELECT d."materialTecnicoId", d."materialTecnicoPadreId", d."fuenteCalculo", d."ratioMezcla", d."orden"
         FROM "MaterialDependencia" d
         ${whereClause}`,
        filteredIds
      )
    : await (prisma as any).$queryRawUnsafe(
        `SELECT d."materialTecnicoId", d."materialTecnicoPadreId", d."fuenteCalculo", d."ratioMezcla", d."orden"
         FROM "MaterialDependencia" d`
      );

  const nodeIds = new Set<string>();
  for (const row of edgeRows) {
    nodeIds.add(String(row.materialTecnicoId));
    nodeIds.add(String(row.materialTecnicoPadreId));
  }
  for (const id of filteredIds) nodeIds.add(id);

  const nodes = Array.from(nodeIds).map((id) => ({ id }));
  const edges = edgeRows.map((row: any) => ({
    from: String(row.materialTecnicoId),
    to: String(row.materialTecnicoPadreId),
    fuenteCalculo: String(row.fuenteCalculo || "CONSTANTE"),
    ratioMezcla:
      row.ratioMezcla === undefined || row.ratioMezcla === null ? null : Number(row.ratioMezcla),
    orden: Number(row.orden || 0),
  }));

  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node.id, []);
  for (const edge of edges) {
    const arr = adjacency.get(edge.from) || [];
    arr.push(edge.to);
    adjacency.set(edge.from, arr);
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const cyclePath: string[] = [];

  const dfs = (node: string, trail: string[]): boolean => {
    if (inStack.has(node)) {
      const idx = trail.indexOf(node);
      const path = idx >= 0 ? [...trail.slice(idx), node] : [node];
      cyclePath.splice(0, cyclePath.length, ...path);
      return true;
    }
    if (visited.has(node)) return false;

    visited.add(node);
    inStack.add(node);
    const next = adjacency.get(node) || [];
    for (const n of next) {
      if (dfs(n, [...trail, n])) return true;
    }
    inStack.delete(node);
    return false;
  };

  let hasCycle = false;
  for (const node of nodes) {
    if (dfs(node.id, [node.id])) {
      hasCycle = true;
      break;
    }
  }

  return {
    nodes,
    edges,
    hasCycle,
    cyclePath,
  };
}

async function evaluateMaterialCompatibility(materialTecnicoIds: string[]) {
  const ids = Array.from(new Set(materialTecnicoIds.map((x) => String(x || "").trim()).filter((x) => !!x)));
  if (ids.length < 2) {
    return { compatibilityErrors: [] as any[], compatibilityWarnings: [] as any[] };
  }

  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT c."materialTecnicoAId", c."materialTecnicoBId", c."tipo", c."regla", c."mensaje"
     FROM "MaterialCompatibilidad" c
     WHERE c."materialTecnicoAId" = ANY($1::text[])
       AND c."materialTecnicoBId" = ANY($1::text[])`,
    ids
  );

  const compatibilityErrors: any[] = [];
  const compatibilityWarnings: any[] = [];

  for (const row of rows) {
    const tipo = normalizeTipoCompatibilidad(row?.tipo);
    const payload = {
      materialTecnicoAId: String(row.materialTecnicoAId),
      materialTecnicoBId: String(row.materialTecnicoBId),
      tipo,
      regla: row.regla || null,
      mensaje: row.mensaje || null,
    };
    if (tipo === "INCOMPATIBLE") {
      compatibilityErrors.push(payload);
    } else if (tipo === "CONDICIONAL") {
      compatibilityWarnings.push(payload);
    }
  }

  return { compatibilityErrors, compatibilityWarnings };
}

function normalizeOptionalUpperText(value: any): string | null {
  const normalized = (value || "").toString().trim().toUpperCase();
  return normalized ? normalized : null;
}

function normalizeRolRecetaSugerido(value: any): string | null {
  const normalized = (value || "").toString().trim().toUpperCase();
  if (!normalized) return null;

  return ROLE_RECIPE_ALIAS_TO_CANONICAL[normalized] || normalized;
}

function normalizeCatalogLabel(value: any): string | null {
  const normalized = (value || "")
    .toString()
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
  return normalized ? normalized : null;
}

function normalizeOptionalHelpText(value: any): string | null {
  const normalized = (value || "")
    .toString()
    .trim()
    .replace(/\s+/g, " ");
  return normalized ? normalized : null;
}

function buildCategoryHelpDescription(categoryName: string | null): string {
  const name = String(categoryName || "").trim().toUpperCase();
  if (!name) {
    return "Categoría técnica para agrupar insumos por función constructiva y facilitar compatibilidad, selección y costos.";
  }

  if (name.includes("ADIT")) {
    return `Categoría ${name}: agrupa modificadores de mezcla. Se clasifica así porque estos productos ajustan propiedades del sistema base (trabajabilidad, impermeabilidad, fraguado o desempeño).`;
  }
  if (name.includes("IMPER") || name.includes("MEMBR")) {
    return `Categoría ${name}: agrupa soluciones de impermeabilización. Se clasifica así porque su objetivo principal es controlar paso de agua, humedad y filtraciones en la envolvente.`;
  }
  if (name.includes("SELL")) {
    return `Categoría ${name}: agrupa selladores y cierre de juntas. Se clasifica así porque su función es mantener continuidad, estanqueidad y absorción de movimiento en uniones.`;
  }
  if (name.includes("CEMENT") || name.includes("MORTER") || name.includes("CONSTRU")) {
    return `Categoría ${name}: agrupa materiales cementicios/minerales de base. Se clasifica así porque actúan como cuerpo estructural o matriz principal del sistema aplicado.`;
  }
  if (name.includes("EPOX") || name.includes("EPÓX")) {
    return `Categoría ${name}: agrupa sistemas epóxicos de alto desempeño. Se clasifica así por su química de resina/reactivo orientada a adherencia, resistencia química y durabilidad.`;
  }
  if (name.includes("REFUER") || name.includes("MALLA") || name.includes("FIBRA")) {
    return `Categoría ${name}: agrupa componentes de refuerzo. Se clasifica así porque controlan fisuración, distribuyen esfuerzos y estabilizan la capa de trabajo.`;
  }
  if (name.includes("PINT") || name.includes("RECUBR")) {
    return `Categoría ${name}: agrupa acabados y recubrimientos funcionales. Se clasifica así porque protegen la superficie frente a ambiente, tránsito y exposición UV/química.`;
  }

  return `Categoría ${name}: agrupa insumos por función técnica dominante. Se clasifica así para ordenar reglas de compatibilidad, cálculo y buenas prácticas por tipo de sistema.`;
}

function normalizeUnidadMedida(value: any): string {
  const normalized = (value || "").toString().trim().toUpperCase();
  const aliases: Record<string, string> = {
    KG: "KG",
    KILO: "KG",
    KILOGRAMA: "KG",
    KILOGRAMO: "KG",
    LT: "LT",
    L: "LT",
    LITRO: "LT",
    LITROS: "LT",
    UND: "UND",
    UNIDAD: "UND",
    UNIDADES: "UND",
  };
  return aliases[normalized] || "KG";
}

function normalizePrioridadProveedor(value: any): number | null {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return null;
  return Math.max(1, Math.min(999, parsed));
}

function normalizeTiposDependenciaPermitidos(value: any): string | null {
  const allowed = new Set([
    "POR_RESULTADO_BASE",
    "RELACION_INSUMO",
    "RENDIMIENTO_AREA",
    "RELACION_ESTEQUIOMETRICA",
    "RENDIMIENTO_UNIDAD",
    "MANUAL",
  ]);

  const normalized = (value || "")
    .toString()
    .split(",")
    .map((item: string) => item.trim().toUpperCase())
    .filter((item: string) => !!item)
    .filter((item: string) => allowed.has(item));

  if (!normalized.length) return null;
  return Array.from(new Set(normalized)).join(",");
}

function makeStableCatalogId(prefix: string, value: string): string {
  const normalized = normalizeMaterialName(value).replace(/\s+/g, "-");
  return `${prefix}-${normalized || randomUUID()}`;
}

async function upsertMaterialCategoria(nombre: string | null): Promise<string | null> {
  if (!nombre) return null;
  const id = makeStableCatalogId("cat", nombre);
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `INSERT INTO "MaterialCategoria" ("id", "nombre")
     VALUES ($1, $2)
     ON CONFLICT ("nombre") DO UPDATE
     SET "nombre" = EXCLUDED."nombre"
     RETURNING "id"`,
    id,
    nombre
  );
  return String(rows?.[0]?.id || id);
}

async function upsertMaterialFamilia(nombre: string | null, categoriaId: string | null): Promise<string | null> {
  if (!nombre) return null;
  const id = makeStableCatalogId("fam", nombre);
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `INSERT INTO "MaterialFamiliaTecnica" ("id", "nombre", "categoriaId")
     VALUES ($1, $2, $3)
     ON CONFLICT ("nombre") DO UPDATE
     SET "categoriaId" = COALESCE(EXCLUDED."categoriaId", "MaterialFamiliaTecnica"."categoriaId")
     RETURNING "id"`,
    id,
    nombre,
    categoriaId
  );
  return String(rows?.[0]?.id || id);
}

async function upsertMaterialSubfamilia(nombre: string | null, familiaId: string | null): Promise<string | null> {
  if (!nombre) return null;
  const id = makeStableCatalogId("subfam", nombre);
  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `INSERT INTO "MaterialSubfamiliaTecnica" ("id", "nombre", "familiaId")
     VALUES ($1, $2, $3)
     ON CONFLICT ("nombre") DO UPDATE
     SET "familiaId" = COALESCE(EXCLUDED."familiaId", "MaterialSubfamiliaTecnica"."familiaId")
     RETURNING "id"`,
    id,
    nombre,
    familiaId
  );
  return String(rows?.[0]?.id || id);
}

async function upsertMaterialRol(codigo: string | null): Promise<string | null> {
  if (!codigo) return null;
  const id = makeStableCatalogId("rol", codigo);

  const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id" FROM "MaterialRolReceta" WHERE "codigo" = $1 LIMIT 1`,
    codigo
  );
  const existingId = String(existingRows?.[0]?.id || "").trim();
  if (existingId) {
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialRolReceta"
       SET "nombre" = $2
       WHERE "id" = $1`,
      existingId,
      codigo
    );
    return existingId;
  }

  const rows: any[] = await (prisma as any).$queryRawUnsafe(
    `INSERT INTO "MaterialRolReceta" ("id", "codigo", "nombre")
     VALUES ($1, $2, $3)
     ON CONFLICT ("id") DO UPDATE
     SET "codigo" = EXCLUDED."codigo",
         "nombre" = EXCLUDED."nombre"
     RETURNING "id"`,
    id,
    codigo,
    codigo
  );
  return String(rows?.[0]?.id || id);
}

async function resolveMaterialTaxonomyReferences(input: any): Promise<{
  categoria: string | null;
  categoriaId: string | null;
  familiaTecnica: string | null;
  familiaTecnicaId: string | null;
  subfamiliaTecnica: string | null;
  subfamiliaTecnicaId: string | null;
  rolRecetaSugerido: string | null;
  rolRecetaSugeridoId: string | null;
}> {
  const categoria = normalizeOptionalUpperText(input?.categoria);
  const familiaTecnica = normalizeOptionalUpperText(input?.familiaTecnica);
  const subfamiliaTecnica = normalizeOptionalUpperText(input?.subfamiliaTecnica);
  const rolRecetaSugerido = normalizeRolRecetaSugerido(input?.rolRecetaSugerido);

  const categoriaId = await upsertMaterialCategoria(categoria);
  const familiaTecnicaId = await upsertMaterialFamilia(familiaTecnica, categoriaId);
  const subfamiliaTecnicaId = await upsertMaterialSubfamilia(subfamiliaTecnica, familiaTecnicaId);
  const rolRecetaSugeridoId = await upsertMaterialRol(rolRecetaSugerido);

  return {
    categoria,
    categoriaId,
    familiaTecnica,
    familiaTecnicaId,
    subfamiliaTecnica,
    subfamiliaTecnicaId,
    rolRecetaSugerido,
    rolRecetaSugeridoId,
  };
}

function normalizeTipoDependenciaCalculo(value: any): string {
  const allowed = [
    "POR_RESULTADO_BASE",
    "RELACION_INSUMO",
    "RENDIMIENTO_AREA",
    "RELACION_ESTEQUIOMETRICA",
    "RENDIMIENTO_UNIDAD",
    "MANUAL",
  ];
  const normalized = (value || "").toString().trim().toUpperCase();
  return allowed.includes(normalized) ? normalized : "POR_RESULTADO_BASE";
}

function normalizeOrdenCalculo(value: any, fallback = 0): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.floor(parsed));
}

function validateTemplateSupplyDependencies(supplies: any[]) {
  const rows = Array.isArray(supplies) ? supplies.filter((item: any) => !!item?.materialId) : [];
  const materialIds = new Set(rows.map((item: any) => String(item.materialId)));

  for (const item of rows) {
    const materialId = String(item.materialId);
    const dependeDeMaterialId = String(item?.dependeDeMaterialId || "").trim();

    if (!dependeDeMaterialId) continue;

    if (dependeDeMaterialId === materialId) {
      throw new Error(`Dependencia inválida: ${materialId} no puede depender de sí mismo.`);
    }

    if (!materialIds.has(dependeDeMaterialId)) {
      throw new Error(`Dependencia inválida: ${materialId} depende de un insumo inexistente en la plantilla.`);
    }
  }

  const adjacency = new Map<string, string[]>();
  for (const item of rows) {
    const materialId = String(item.materialId);
    const dependeDeMaterialId = String(item?.dependeDeMaterialId || "").trim();
    if (!adjacency.has(materialId)) adjacency.set(materialId, []);
    if (dependeDeMaterialId) {
      adjacency.get(materialId)!.push(dependeDeMaterialId);
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (node: string): boolean => {
    if (visiting.has(node)) return true;
    if (visited.has(node)) return false;

    visiting.add(node);
    const deps = adjacency.get(node) || [];
    for (const dep of deps) {
      if (dfs(dep)) return true;
    }
    visiting.delete(node);
    visited.add(node);
    return false;
  };

  for (const node of adjacency.keys()) {
    if (dfs(node)) {
      throw new Error("Dependencia cíclica detectada en insumos de plantilla.");
    }
  }
}

function normalizeMaterialScopeKey(value: any): string {
  return (value || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeMaterialScopeIdToken(value: any): string {
  return (value || "")
    .toString()
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function toScopePascalCase(value: string): string {
  if (!value) return "";
  return value
    .split("_")
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join("");
}

function applyLegacyBaseAliases(scope: Record<string, number>) {
  const aliases: Array<[string, string]> = [
    ["esp_min", "espesor_minimo"],
    ["espesor_minimo", "esp_min"],
    ["esp_max", "espesor_max"],
    ["espesor_max", "esp_max"],
    ["espesor_min", "esp_min"],
    ["espesor_min", "espesor_minimo"],
  ];

  for (const [target, source] of aliases) {
    if (Number.isFinite(scope[target])) continue;
    const sourceValue = Number(scope[source]);
    if (Number.isFinite(sourceValue)) {
      scope[target] = sourceValue;
    }
  }
}

function registerMaterialInScope(
  scope: Record<string, number>,
  material: { id?: string; nombre?: string } | undefined,
  cantidadReal: number
) {
  const materialNameKey = normalizeMaterialScopeKey(material?.nombre);
  const materialIdToken = normalizeMaterialScopeIdToken(material?.id);
  const pascalName = toScopePascalCase(materialNameKey);

  if (materialIdToken) {
    scope[`MAT_${materialIdToken}_QTY`] = cantidadReal;
  }

  if (materialNameKey) {
    scope[`${materialNameKey}_qty`] = cantidadReal;
  }

  if (pascalName) {
    scope[`${pascalName}Qty`] = cantidadReal;
  }

  if (materialNameKey.includes("cemento")) {
    scope.CementoKg = cantidadReal;
    scope.cementoKg = cantidadReal;
    scope.cemento_kg = cantidadReal;
    scope.cemento = cantidadReal;
  }
}

function isDiscreteCommercialUnit(unit: any): boolean {
  const normalized = String(unit || "").trim().toUpperCase();
  if (!normalized) return true;

  const continuousUnits = new Set([
    "KG",
    "G",
    "GR",
    "LT",
    "L",
    "ML",
    "M2",
    "M3",
    "CM",
    "CM2",
    "CM3",
  ]);

  const discreteUnits = new Set([
    "UND",
    "UNIDAD",
    "SACO",
    "ROLLO",
    "CUÑETE",
    "CUNETE",
    "BIDON",
    "BALDE",
    "CAJA",
    "PAQ",
    "PAQUETE",
    "GAL",
    "GALON",
  ]);

  if (continuousUnits.has(normalized)) return false;
  if (discreteUnits.has(normalized)) return true;
  return true;
}

function normalizePurchaseQuantity(value: number, unit: any): number {
  const safeValue = Math.max(0, Number(value || 0));
  if (!Number.isFinite(safeValue)) return 0;
  if (isDiscreteCommercialUnit(unit)) return Math.ceil(safeValue);
  return Math.round((safeValue + Number.EPSILON) * 1000) / 1000;
}

async function syncTaskAssignments(
  tareaId: string,
  recursosAsignados: any,
  personalAsignado: any,
  context?: {
    espacioId?: string | null;
    templateId?: string | null;
    valoresDinamicos?: Record<string, any>;
    source?: "TEMPLATE" | "MANUAL" | "EXPERTO";
    traceId?: string | null;
  }
) {
  const evaluateFormulaUnsafe = (formula: string, scope: Record<string, number>, fallback?: number): number => {
    const expression = (formula || "").toString().trim();
    const safeFallback = Number.isFinite(Number(fallback)) ? Number(fallback) : Number(scope.Area || 0);
    if (!expression) return safeFallback;

    try {
      const fn = new Function("scope", `with (scope) { return (${expression}); }`);
      const value = Number(fn(scope));
      return Number.isFinite(value) ? value : safeFallback;
    } catch {
      return safeFallback;
    }
  };

  const computeBaseQuantity = async (): Promise<{ baseQuantity: number; scope: Record<string, number> }> => {
    const espacioId = context?.espacioId;
    if (!espacioId) return { baseQuantity: 0, scope: { Area: 0, Perimetro: 0 } };

    const espacio = await (prisma as any).espacio.findUnique({
      where: { id: espacioId },
      select: { area: true, perimetro: true, largo: true, ancho: true },
    });

    if (!espacio) return { baseQuantity: 0, scope: { Area: 0, Perimetro: 0 } };

    const scope: Record<string, number> = {
      Area: Number(espacio.area || 0),
      Perimetro: Number(espacio.perimetro || 0),
      Largo: Number(espacio.largo || 0),
      Ancho: Number(espacio.ancho || 0),
      Volumen: Number(espacio.area || 0),
      ResultadoBase: Number(espacio.area || 0),
    };

    const dynamicVars = context?.valoresDinamicos || {};
    for (const [key, value] of Object.entries(dynamicVars)) {
      const numeric = Number(value);
      if (Number.isFinite(numeric)) {
        scope[key] = numeric;
        scope[normalizeMaterialScopeKey(key)] = numeric;
      }
    }

    applyLegacyBaseAliases(scope);

    if (!context?.templateId) return { baseQuantity: Number(scope.Area || 0), scope };

    const template = await (prisma as any).actividadTemplate.findUnique({
      where: { id: context.templateId },
      select: { formulaVolumenBase: true },
    });

    if (!template?.formulaVolumenBase) return { baseQuantity: Number(scope.Area || 0), scope };
    return { baseQuantity: evaluateFormulaUnsafe(template.formulaVolumenBase, scope, 0), scope };
  };

  const { baseQuantity, scope } = await computeBaseQuantity();
  scope.ResultadoBase = Number.isFinite(baseQuantity) ? Number(baseQuantity) : 0;
  scope.resultado_base = scope.ResultadoBase;
  scope.Volumen = scope.ResultadoBase;
  scope.volumen = scope.ResultadoBase;

  const overlayExpertMode = String(context?.source || "").toUpperCase() === "EXPERTO";
  if (!overlayExpertMode) {
    await (prisma as any).asignacionRecurso.deleteMany({ where: { tareaId } });
    await (prisma as any).asignacionPersonal.deleteMany({ where: { tareaId } });
  }

  const recursos = Array.isArray(recursosAsignados) ? recursosAsignados : [];

  const shouldApplyTemplateSupplies =
    !overlayExpertMode &&
    !!context?.templateId;

  if (shouldApplyTemplateSupplies && context?.templateId) {
    const template = await (prisma as any).actividadTemplate.findUnique({
      where: { id: context.templateId },
      select: {
        insumosDinamicos: {
          include: {
            material: {
              select: {
                id: true,
                nombre: true,
                activo: true,
                marcadoParaBorrar: true,
                desperdicioSugerido: true,
                unidadComercial: true,
                unidadMedida: true,
              },
            },
          },
        },
      },
    });

    const orderedSupplies = Array.isArray(template?.insumosDinamicos)
      ? [...template.insumosDinamicos].sort((a: any, b: any) => {
          const orderA = Number(a?.ordenCalculo || 0);
          const orderB = Number(b?.ordenCalculo || 0);
          if (orderA !== orderB) return orderA - orderB;
          return String(a?.materialId || "").localeCompare(String(b?.materialId || ""));
        })
      : [];

    for (const insumo of orderedSupplies) {
      const materialId = String(insumo?.materialId || "").trim();
      const material = insumo?.material;
      if (!materialId || !material) continue;
      if (material.activo === false || material.marcadoParaBorrar === true) continue;

      const formula = String(insumo?.formulaConsumo || "ResultadoBase").trim() || "ResultadoBase";
      const cantidadTeorica = evaluateFormulaUnsafe(formula, scope);
      const desperdicio = Number(material?.desperdicioSugerido || 0);
      const safeDesperdicio = Number.isFinite(desperdicio) ? desperdicio : 0;
      const unidad = material?.unidadComercial || material?.unidadMedida || "UND";
      const cantidadReal = normalizePurchaseQuantity(cantidadTeorica * (1 + safeDesperdicio), unidad);

      registerMaterialInScope(
        scope,
        {
          id: String(material?.id || materialId),
          nombre: String(material?.nombre || ""),
        },
        Number(cantidadReal)
      );

      if (!Number.isFinite(cantidadReal) || cantidadReal <= 0) continue;

      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO "AsignacionRecurso"
           ("id", "tareaId", "materialId", "cantidad", "costoUnitario", "source", "traceId", "cantidadTeorica", "unidadTeorica", "cantidadComercial", "unidadComercial")
         VALUES
           ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        randomUUID(),
        tareaId,
        materialId,
        Number(cantidadReal),
        0,
        "TEMPLATE",
        null,
        Number(cantidadTeorica),
        material?.unidadMedida || material?.unidadComercial || "UND",
        Number(cantidadReal),
        unidad
      );
    }
  }

  for (const recurso of recursos) {
    const tipo = String(recurso?.tipo || "").toLowerCase();
    const recursoId = String(recurso?.recursoId || "").trim();
    let cantidad = Number(recurso?.cantidad || 0);
    const source = String(recurso?.source || context?.source || "MANUAL").toUpperCase();
    const traceId = recurso?.traceId || context?.traceId || null;

    if (!recursoId || !Number.isFinite(cantidad)) continue;

    if (tipo === "material") {
      const material = await (prisma as any).material.findUnique({
        where: { id: recursoId },
        select: {
          id: true,
          nombre: true,
          activo: true,
          marcadoParaBorrar: true,
          tipoRendimiento: true,
          rendimientoTeorico: true,
          desperdicioSugerido: true,
        },
      });

      if (!material || material.activo === false || material.marcadoParaBorrar === true) {
        continue;
      }

      if (cantidad <= 0) {
        const tipoRendimiento = normalizeTipoRendimiento(material?.tipoRendimiento);
        const rendimiento = Number(material?.rendimientoTeorico || 0);
        const desperdicio = Number(material?.desperdicioSugerido || 0);
        const safeDesperdicio = Number.isFinite(desperdicio) ? desperdicio : 0;

        if (tipoRendimiento === "DOSIS_CEMENTO_PCT" && Number.isFinite(rendimiento) && rendimiento > 0) {
          const cementoKg = Number(
            scope.CementoKg ??
              scope.cementoKg ??
              scope.cemento_kg ??
              scope.cemento ??
              context?.valoresDinamicos?.cemento_kg ??
              context?.valoresDinamicos?.cementoKg ??
              context?.valoresDinamicos?.CementoKg ??
              0
          );

          if (Number.isFinite(cementoKg) && cementoKg > 0) {
            const cantidadTeorica = cementoKg * (rendimiento / 100);
            cantidad = cantidadTeorica * (1 + safeDesperdicio);
          }
        } else if (tipoRendimiento === "M3_UNIDAD" && Number.isFinite(rendimiento) && rendimiento > 0) {
          const volumenM3 = Number(
            scope.Volumen ??
              scope.volumen ??
              scope.volumen_m3 ??
              scope.m3 ??
              context?.valoresDinamicos?.volumen_m3 ??
              context?.valoresDinamicos?.volumen ??
              context?.valoresDinamicos?.m3 ??
              0
          );

          const baseM3 = Number.isFinite(volumenM3) && volumenM3 > 0 ? volumenM3 : baseQuantity;
          if (Number.isFinite(baseM3) && baseM3 > 0) {
            const cantidadTeorica = baseM3 / rendimiento;
            cantidad = cantidadTeorica * (1 + safeDesperdicio);
          }
        } else if (Number.isFinite(rendimiento) && rendimiento > 0 && baseQuantity > 0) {
          const cantidadTeorica = baseQuantity / rendimiento;
          cantidad = cantidadTeorica * (1 + safeDesperdicio);
        }
      }

      if (!Number.isFinite(cantidad) || cantidad <= 0) continue;

      await (prisma as any).$executeRawUnsafe(
        `DELETE FROM "AsignacionRecurso"
         WHERE "tareaId" = $1
           AND "materialId" = $2`,
        tareaId,
        recursoId
      );

      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO "AsignacionRecurso"
           ("id", "tareaId", "materialId", "cantidad", "costoUnitario", "source", "traceId", "cantidadTeorica", "unidadTeorica", "cantidadComercial", "unidadComercial")
         VALUES
           ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        randomUUID(),
        tareaId,
        recursoId,
        Number(cantidad),
        0,
        source,
        traceId,
        Number(cantidad),
        material?.unidadMedida || material?.unidadComercial || "UND",
        Number(cantidad),
        material?.unidadComercial || material?.unidadMedida || "UND"
      );

      registerMaterialInScope(
        scope,
        {
          id: String(material?.id || recursoId),
          nombre: String(material?.nombre || ""),
        },
        Number(cantidad)
      );
      continue;
    }

    if (tipo === "equipo") {
      if (cantidad <= 0) continue;

      const equipo = await (prisma as any).equipo.findUnique({
        where: { id: recursoId },
        select: { costoDia: true },
      });

      await (prisma as any).$executeRawUnsafe(
        `DELETE FROM "AsignacionRecurso"
         WHERE "tareaId" = $1
           AND "equipoId" = $2`,
        tareaId,
        recursoId
      );

      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO "AsignacionRecurso"
           ("id", "tareaId", "equipoId", "cantidad", "costoUnitario", "source", "traceId", "cantidadTeorica", "unidadTeorica", "cantidadComercial", "unidadComercial")
         VALUES
           ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        randomUUID(),
        tareaId,
        recursoId,
        Number(cantidad),
        Number(equipo?.costoDia || 0),
        source,
        traceId,
        Number(cantidad),
        "UND",
        Number(cantidad),
        "UND"
      );
    }
  }

  const personal = Array.isArray(personalAsignado) ? personalAsignado : [];
  for (const asignacion of personal) {
    const personalId = String(asignacion?.personalId || "").trim();
    const cantidad = Math.max(1, Math.floor(Number(asignacion?.cantidad || 1)));

    if (!personalId) continue;

    const person = await (prisma as any).personal.findUnique({
      where: { id: personalId },
      select: { costoDia: true },
    });

    for (let i = 0; i < cantidad; i += 1) {
      await (prisma as any).asignacionPersonal.create({
        data: {
          tareaId,
          personalId,
          costoDia: Number(person?.costoDia || 0),
        },
      });
    }
  }
}

async function applyExpertPackageToTask(taskId: string, payload: any) {
  const task = await (prisma as any).tarea.findUnique({
    where: { id: taskId },
    select: { id: true, espacioId: true, templateId: true, valoresDinamicos: true },
  });

  if (!task) {
    throw new Error("Actividad no encontrada");
  }

  const isClosed = await isProjectClosedBySpaceId(task.espacioId);
  if (isClosed) {
    throw new Error("Proyecto con presupuesto cerrado; crea una adenda para aplicar cambios expertos");
  }

  const expertLines = Array.isArray(payload?.lines) ? payload.lines : [];
  const resources = expertLines
    .filter((line: any) => line?.selectedProduct?.id)
    .map((line: any) => ({
      tipo: "material",
      recursoId: String(line.selectedProduct.id),
      cantidad: Number(line.selectedProduct.quantity || line.requirement?.cantidad || 0),
      source: "EXPERTO",
    }))
    .filter((r: any) => r.recursoId && Number.isFinite(r.cantidad) && r.cantidad > 0);

  const traceId = randomUUID();
  await (prisma as any).$executeRawUnsafe(
    `INSERT INTO "ExpertDecisionTrace" ("id", "tareaId", "diagnosticoId", "escenario", "resumen", "payload")
     VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    traceId,
    task.id,
    payload?.diagnosticoId || null,
    payload?.scenario || null,
    JSON.stringify({
      resourcesCount: resources.length,
      total: Number(payload?.total || 0),
      unresolved: Number(payload?.unresolved || 0),
    }),
    JSON.stringify(payload || {})
  );

  const valores = (() => {
    if (!task.valoresDinamicos) return {};
    if (typeof task.valoresDinamicos === "string") {
      try {
        return JSON.parse(task.valoresDinamicos || "{}");
      } catch {
        return {};
      }
    }
    return task.valoresDinamicos;
  })();

  await syncTaskAssignments(task.id, resources, [], {
    espacioId: task.espacioId,
    templateId: task.templateId || null,
    valoresDinamicos: valores,
    source: "EXPERTO",
    traceId,
  });

  return { taskId: task.id, traceId, resourcesApplied: resources.length };
}

// --- API ROUTES ---

// 1. List Projects
app.get("/api/projects", async (req, res) => {
  try {
    const projects = await (prisma as any).proyecto.findMany({
      include: {
        espacios: {
          include: {
            tareas: {
              include: {
                template: {
                  include: {
                    insumosDinamicos: {
                      include: { material: true },
                    },
                    equipo: true,
                    consumible: true,
                  },
                },
                recursos: {
                  include: {
                    material: true,
                    equipo: true,
                    consumible: true,
                  },
                },
                personal: {
                  include: {
                    personal: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const normalized = projects.map((project: any) => ({
      ...project,
      espacios: (project.espacios || []).map((space: any) => ({
        ...space,
        tareas: (space.tareas || []).map((task: any) => ({
          ...task,
          template: normalizeTemplateForUi(task.template),
        })),
      })),
    }));

    res.json(normalized);
  } catch (e: any) {
    console.error("❌ ERROR API /projects:", e);
    res.status(500).json({ error: e.message });
  }
});

// 2. Create Project
app.post("/api/projects", async (req, res) => {
  try {
    const {
      nombre,
      cliente,
      ubicacion,
      telefonoCliente,
      cargoCliente,
      encargadoDalca,
      horarioSemanalDiurno,
      horarioSemanalNocturno,
      horarioFindeDiurno,
      horarioFindeNocturno,
      diasSeleccionados,
    } = req.body;
    const project = await (prisma as any).proyecto.create({
      data: {
        nombre,
        cliente,
        ubicacion,
        telefonoCliente,
        cargoCliente,
        encargadoDalca,
        horarioSemanalDiurno: !!horarioSemanalDiurno,
        horarioSemanalNocturno: !!horarioSemanalNocturno,
        horarioFindeDiurno: !!horarioFindeDiurno,
        horarioFindeNocturno: !!horarioFindeNocturno,
        diasSeleccionados,
      },
    });
    res.json(project);
  } catch (e: any) {
    console.error("❌ ERROR API /projects:", e);
    res.status(500).json({ error: e.message });
  }
});

// Delete Project
app.delete("/api/projects/:id", async (req, res) => {
  try {
    await (prisma as any).proyecto.delete({
      where: { id: req.params.id },
    });
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 3. Get Project Budget & Critical Path
app.get("/api/projects/:id/analysis", async (req, res) => {
  try {
    const { id } = req.params;
    const apu = await calculateProjectApuCost(id);

    const insumosGlobales: Record<string, { cantidad: number, unidad: string, costo: number }> = {};
    for (const uo of apu.unidadesObra) {
      for (const activity of uo.actividades) {
        for (const resource of activity.recursos) {
          if (!insumosGlobales[resource.nombre]) {
            insumosGlobales[resource.nombre] = {
              cantidad: 0,
              unidad: resource.tipo,
              costo: 0,
            };
          }

          insumosGlobales[resource.nombre].cantidad += Number(resource.cantidadReal || 0);
          insumosGlobales[resource.nombre].costo += Number(resource.subtotal || 0);
        }
      }
    }

    const budget = {
      proyectoId: apu.proyectoId,
      nombre: apu.nombreProyecto,
      costoMateriales: apu.totalesPorTipo.materiales,
      costoConsumibles: apu.totalesPorTipo.consumibles,
      costoManoObra: apu.totalesPorTipo.manoObra,
      costoEquipos: apu.totalesPorTipo.equipos,
      costoTotal: apu.totalProyecto,
      detallesPorEspacio: apu.unidadesObra.map((u) => ({
        id: u.espacioId,
        espacio: u.nombre,
        area: u.dimensiones.areaPiso,
        costoEstimado: u.totalUO,
      })),
      insumosGlobales,
    };

    // Get spaces to calculate CPM for each
    const project = await (prisma as any).proyecto.findUnique({
      where: { id },
      include: { espacios: true },
    });

    const cpmResults = [];
    if (project) {
      for (const espacio of project.espacios) {
        const cpm = await calculateCriticalPath(espacio.id);
        cpmResults.push({ espacio: espacio.nombre, tasks: cpm });
      }
    }

    res.json({ budget, cpmResults });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 3.1. Get Project APU Cost Breakdown (Jerárquico)
app.get("/api/projects/:id/apu-costs", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await calculateProjectApuCost(id);
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 3.1.1. Get Space/UO APU Cost Breakdown
app.get("/api/spaces/:id/apu-costs", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await calculateSpaceApuCost(id);
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 3.2. List Project Revisions
app.get("/api/projects/:id/revisions", async (req, res) => {
  try {
    const { id } = req.params;
    const revisions = await listProjectRevisions(id);
    res.json(revisions);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// D8: memoria tecnica automatica por proyecto
app.get("/api/projects/:id/technical-memory", async (req, res) => {
  try {
    const { id } = req.params;
    const format = String(req.query?.format || "json").toLowerCase();
    const report = await buildTechnicalMemory(id);

    if (format === "markdown" || format === "md") {
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      return res.send(report.markdown);
    }

    res.json(report);
  } catch (e: any) {
    const message = String(e?.message || "");
    if (message.toLowerCase().includes("no encontrado")) {
      return res.status(404).json({ error: message });
    }
    res.status(500).json({ error: message || "No se pudo generar memoria tecnica" });
  }
});

// 3.3. Create Addendum Revision (post-cierre)
app.post("/api/projects/:id/revisions/addendum", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await createAddendumRevision(id, {
      motivo: req.body?.motivo,
      creadoPor: req.body?.creadoPor,
    });
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 3.4. Close Revision and Persist Snapshot
app.post("/api/projects/:id/revisions/close", async (req, res) => {
  try {
    const { id } = req.params;
    const result = await closeProjectRevision(id, {
      motivo: req.body?.motivo,
      cerradoPor: req.body?.cerradoPor,
    });
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4. List Activity Templates (Services)
app.get("/api/templates", async (req, res) => {
  try {
    const templates = await (prisma as any).actividadTemplate.findMany({
      include: {
        insumosDinamicos: {
          include: { material: true },
        },
        equipo: true,
        consumible: true,
      },
    });

    const withTools = await Promise.all(
      templates.map(async (template: any) => {
        const herramientasMinimas = await getTemplateTools(String(template.id));
        const personalRequerido = await getTemplatePersonal(String(template.id));
        return normalizeTemplateForUi({
          ...template,
          herramientasMinimas,
          personalRequerido,
        });
      })
    );

    res.json(withTools);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4.1. Create Activity Template
app.post("/api/templates", async (req, res) => {
  try {
    const {
      nombre,
      descripcion,
      categoria,
      arquetipo,
      variablesJSON,
      formulaVolumenBase,
      rendimientoM2Dia,
      insumosDinamicos,
      herramientasMinimas,
      personalRequerido,
      personalMinimo,
    } = req.body;
    const normalizedArquetipo = normalizeTemplateArquetipo(arquetipo);
    const formulaValue = formulaVolumenBase || "Area";

    const formulaErrors = validateTemplateMasterFormula({
      arquetipo: normalizedArquetipo,
      formulaVolumenBase: formulaValue,
      variablesJSON,
    });
    if (formulaErrors.length > 0) {
      return res.status(400).json({
        error: "Validacion de formula maestra fallida",
        details: formulaErrors,
      });
    }

    console.log(`📝 Solicitud de nueva plantilla: ${nombre} (${categoria})`);

    validateTemplateSupplyDependencies(insumosDinamicos);
    await validateTemplateSupplyMaterialsAvailable(insumosDinamicos);

    const createSupplyRows = Array.isArray(insumosDinamicos) ? insumosDinamicos : [];
    const createMaterialById = await getMaterialsSnapshotByIds(
      createSupplyRows.map((row: any) => String(row?.materialId || "").trim())
    );
    const createMeasurementWarnings = validateTemplateSupplyMeasurementCoherence({
      arquetipo: normalizedArquetipo,
      insumosDinamicos: createSupplyRows,
      materialById: createMaterialById,
    });

    // Generar código automático robusto
    const categoriaCode = categoria
      ? categoria.substring(0, 3).toUpperCase()
      : "ACT";

    // Buscar el último código que empiece con este prefijo para evitar colisiones entre categorías similares
    const lastTemplate = await (prisma as any).actividadTemplate.findFirst({
      where: { codigo: { startsWith: `${categoriaCode}-` } },
      orderBy: { codigo: "desc" },
    });

    let nextNum = 1;
    if (lastTemplate) {
      const parts = lastTemplate.codigo.split("-");
      if (parts.length > 1) {
        const num = parseInt(parts[1]);
        if (!isNaN(num)) nextNum = num + 1;
      }
    }

    const codigo = `${categoriaCode}-${String(nextNum).padStart(3, "0")}`;
    console.log(`🏷️ Generando código: ${codigo}`);

    const template = await (prisma as any).actividadTemplate.create({
      data: {
        codigo,
        nombre,
        descripcion,
        categoria: categoria || null,
        arquetipo: normalizedArquetipo,
        variablesJSON:
          typeof variablesJSON === "string"
            ? variablesJSON
            : JSON.stringify(variablesJSON || []),
        formulaVolumenBase: formulaValue,
        rendimientoM2Dia: rendimientoM2Dia ? Number(rendimientoM2Dia) : 1.0,
        insumosDinamicos: {
          create: Array.isArray(insumosDinamicos)
            ? insumosDinamicos.map((ins: any, index: number) => ({
              materialId: ins.materialId,
              formulaConsumo: ins.formulaConsumo,
              tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(ins.tipoDependenciaCalculo),
              dependeDeMaterialId: ins.dependeDeMaterialId ? String(ins.dependeDeMaterialId).trim() : null,
              ordenCalculo: normalizeOrdenCalculo(ins.ordenCalculo, index + 1),
            }))
            : [],
        },
      },
      include: {
        insumosDinamicos: { include: { material: true } },
      },
    });

    await replaceTemplateTools(String(template.id), herramientasMinimas);
    await replaceTemplatePersonal(
      String(template.id),
      Array.isArray(personalRequerido) ? personalRequerido : (Array.isArray(personalMinimo) ? personalMinimo : [])
    );
    const herramientasGuardadas = await getTemplateTools(String(template.id));
    const personalGuardado = await getTemplatePersonal(String(template.id));

    console.log(`✅ Plantilla creada ID: ${template.id}`);

    const versionInfo = await createTemplateVersionIfEnabled(template.id, {
      nombre,
      descripcion,
      categoria,
      arquetipo: normalizedArquetipo,
      variableVinculada: normalizedArquetipo,
      formulaBase: formulaValue,
      parametros: typeof variablesJSON === "string" ? JSON.parse(variablesJSON || "{}") : variablesJSON,
      creadoPor: req.body?.creadoPor || null,
    });

    res.json({
      ...normalizeTemplateForUi({
        ...template,
        herramientasMinimas: herramientasGuardadas,
        personalRequerido: personalGuardado,
      }),
      version: versionInfo,
      warnings: createMeasurementWarnings,
    });
  } catch (e: any) {
    console.error("❌ ERROR API /templates:", e);
    res.status(500).json({ error: e.message });
  }
});

// 4.1.b Update Activity Template
app.put("/api/templates/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombre,
      descripcion,
      categoria,
      arquetipo,
      variablesJSON,
      formulaVolumenBase,
      rendimientoM2Dia,
      insumosDinamicos,
      herramientasMinimas,
      personalRequerido,
      personalMinimo,
    } = req.body;

    validateTemplateSupplyDependencies(insumosDinamicos);
    await validateTemplateSupplyMaterialsAvailable(insumosDinamicos);

    const existing = await (prisma as any).actividadTemplate.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Plantilla no encontrada" });
    }

    const normalizedArquetipo = normalizeTemplateArquetipo(arquetipo || existing.arquetipo);
    const formulaValue = formulaVolumenBase || existing.formulaVolumenBase || "Area";
    const effectiveVariables = variablesJSON !== undefined ? variablesJSON : existing.variablesJSON;

    const updateSupplyRows = Array.isArray(insumosDinamicos) ? insumosDinamicos : [];
    const updateMaterialById = await getMaterialsSnapshotByIds(
      updateSupplyRows.map((row: any) => String(row?.materialId || "").trim())
    );
    const updateMeasurementWarnings = validateTemplateSupplyMeasurementCoherence({
      arquetipo: normalizedArquetipo,
      insumosDinamicos: updateSupplyRows,
      materialById: updateMaterialById,
    });

    const formulaErrors = validateTemplateMasterFormula({
      arquetipo: normalizedArquetipo,
      formulaVolumenBase: formulaValue,
      variablesJSON: effectiveVariables,
    });
    if (formulaErrors.length > 0) {
      return res.status(400).json({
        error: "Validacion de formula maestra fallida",
        details: formulaErrors,
      });
    }

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      await tx.templateInsumo.deleteMany({ where: { templateId: id } });

      return tx.actividadTemplate.update({
        where: { id },
        data: {
          nombre,
          descripcion,
          categoria: categoria || null,
          arquetipo: normalizedArquetipo,
          variablesJSON:
            typeof variablesJSON === "string"
              ? variablesJSON
              : JSON.stringify(variablesJSON || []),
          formulaVolumenBase: formulaValue,
          rendimientoM2Dia: rendimientoM2Dia ? Number(rendimientoM2Dia) : existing.rendimientoM2Dia,
          insumosDinamicos: {
            create: Array.isArray(insumosDinamicos)
              ? insumosDinamicos
                .filter((ins: any) => ins.materialId)
                .map((ins: any, index: number) => ({
                  materialId: ins.materialId,
                  formulaConsumo: ins.formulaConsumo || "ResultadoBase",
                  tipoDependenciaCalculo: normalizeTipoDependenciaCalculo(ins.tipoDependenciaCalculo),
                  dependeDeMaterialId: ins.dependeDeMaterialId ? String(ins.dependeDeMaterialId).trim() : null,
                  ordenCalculo: normalizeOrdenCalculo(ins.ordenCalculo, index + 1),
                }))
              : [],
          },
        },
        include: {
          insumosDinamicos: { include: { material: true } },
          equipo: true,
          consumible: true,
        },
      });
    });

    await replaceTemplateTools(String(id), herramientasMinimas);
    await replaceTemplatePersonal(
      String(id),
      Array.isArray(personalRequerido) ? personalRequerido : (Array.isArray(personalMinimo) ? personalMinimo : [])
    );
    const herramientasGuardadas = await getTemplateTools(String(id));
    const personalGuardado = await getTemplatePersonal(String(id));

    res.json({
      ...normalizeTemplateForUi({ ...updated, herramientasMinimas: herramientasGuardadas, personalRequerido: personalGuardado }),
      warnings: updateMeasurementWarnings,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4.1.c Delete Activity Template
app.delete("/api/templates/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await (prisma as any).actividadTemplate.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: "Plantilla no encontrada" });
    }

    const assignedTasks = await (prisma as any).tarea.count({ where: { templateId: id } });
    if (assignedTasks > 0) {
      return res.status(409).json({
        error: "No se puede eliminar: la plantilla está asignada a una o más actividades de proyecto.",
      });
    }

    await (prisma as any).$transaction(async (tx: any) => {
      await tx.templateInsumo.deleteMany({ where: { templateId: id } });
      await tx.actividadTemplate.delete({ where: { id } });
    });

    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4.2. List Template Versions
app.get("/api/templates/:id/versions", async (req, res) => {
  try {
    const { id } = req.params;
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "templateRootId", "version", "estado", "nombre", "descripcion", "categoria", "arquetipo", "variableVinculada", "formulaBase", "parametros", "creadoEn", "creadoPor"
       FROM "ActividadTemplateVersion"
       WHERE "templateRootId" = $1
       ORDER BY "version" DESC`,
      id
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 4.3. Create New Template Version
app.post("/api/templates/:id/versions", async (req, res) => {
  try {
    const { id } = req.params;
    const rootTemplate = await (prisma as any).actividadTemplate.findUnique({
      where: { id },
    });

    if (!rootTemplate) {
      return res.status(404).json({ error: "Template raíz no encontrado" });
    }

    const version = await createTemplateVersionIfEnabled(id, {
      nombre: req.body?.nombre || rootTemplate.nombre,
      descripcion: req.body?.descripcion ?? rootTemplate.descripcion,
      categoria: req.body?.categoria ?? rootTemplate.categoria,
      arquetipo: req.body?.arquetipo || rootTemplate.arquetipo,
      variableVinculada: req.body?.variableVinculada || req.body?.arquetipo || rootTemplate.arquetipo,
      formulaBase: req.body?.formulaBase || req.body?.formulaVolumenBase || rootTemplate.formulaVolumenBase,
      parametros:
        req.body?.parametros ||
        (typeof rootTemplate.variablesJSON === "string"
          ? JSON.parse(rootTemplate.variablesJSON || "{}")
          : rootTemplate.variablesJSON),
      creadoPor: req.body?.creadoPor || null,
    });

    if (!version) {
      return res.status(400).json({
        error:
          "No se pudo crear la versión. Verifica que hayas aplicado la migración SQL de versionado/snapshots.",
      });
    }

    res.json(version);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 5. List Materials (con Distribuidores y Precios)
app.get("/api/material-brands", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "creadoEn"
       FROM "MaterialMarca"
       ORDER BY "nombre" ASC`
    );

    res.json(
      rows.map((row: any) => ({
        id: String(row.id),
        nombre: String(row.nombre),
        creadoEn: row.creadoEn,
      }))
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-brands", async (req, res) => {
  try {
    const nombre = normalizeCatalogLabel(req.body?.nombre);
    if (!nombre) {
      return res.status(400).json({ error: "El nombre de marca/fabricante es obligatorio" });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "MaterialMarca" ("id", "nombre")
       VALUES ($1, $2)
       ON CONFLICT ("nombre") DO UPDATE
       SET "nombre" = EXCLUDED."nombre"
       RETURNING "id", "nombre", "creadoEn"`,
      randomUUID(),
      nombre
    );

    res.json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-brands/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const nombre = normalizeCatalogLabel(req.body?.nombre);
    if (!nombre) {
      return res.status(400).json({ error: "El nuevo nombre de marca/fabricante es obligatorio" });
    }

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre" FROM "MaterialMarca" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) {
      return res.status(404).json({ error: "Marca/fabricante no encontrado" });
    }

    const currentName = String(existing.nombre || "").trim();

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      const catalogRows: any[] = await tx.$queryRawUnsafe(
        `UPDATE "MaterialMarca"
         SET "nombre" = $1
         WHERE "id" = $2
         RETURNING "id", "nombre", "creadoEn"`,
        nombre,
        id
      );

      await tx.$executeRawUnsafe(
        `UPDATE "Material"
         SET "marca" = $1
         WHERE UPPER(TRIM(COALESCE("marca", ''))) = UPPER(TRIM($2))`,
        nombre,
        currentName
      );

      return catalogRows?.[0] || null;
    });

    if (!updated) {
      return res.status(404).json({ error: "Marca/fabricante no encontrado" });
    }

    res.json(updated);
  } catch (e: any) {
    if (String(e?.message || "").includes("duplicate key value")) {
      return res.status(409).json({ error: "Ya existe una marca/fabricante con ese nombre" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-brands/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre" FROM "MaterialMarca" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) {
      return res.status(404).json({ error: "Marca/fabricante no encontrado" });
    }

    const currentName = String(existing.nombre || "").trim();
    const usageRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total
       FROM "Material"
       WHERE UPPER(TRIM(COALESCE("marca", ''))) = UPPER(TRIM($1))`,
      currentName
    );
    const usageCount = Number(usageRows?.[0]?.total || 0);

    if (usageCount > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: la marca/fabricante está en uso por ${usageCount} insumo(s).`,
        usageCount,
      });
    }

    await (prisma as any).$executeRawUnsafe(
      `DELETE FROM "MaterialMarca" WHERE "id" = $1`,
      id
    );

    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-categories", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT c."id", c."nombre", c."descripcionAyuda", c."grafoAyuda", c."creadoEn",
              COALESCE(mc."total", 0)::int AS "usageCount",
              COALESCE(fc."total", 0)::int AS "familiesCount"
       FROM "MaterialCategoria" c
       LEFT JOIN (
         SELECT "categoriaId", COUNT(*) AS "total"
         FROM "Material"
         GROUP BY "categoriaId"
       ) mc ON mc."categoriaId" = c."id"
       LEFT JOIN (
         SELECT "categoriaId", COUNT(*) AS "total"
         FROM "MaterialFamiliaTecnica"
         GROUP BY "categoriaId"
       ) fc ON fc."categoriaId" = c."id"
       ORDER BY c."nombre" ASC`
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-categories", async (req, res) => {
  try {
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda) || buildCategoryHelpDescription(nombre);
    if (!nombre) {
      return res.status(400).json({ error: "El nombre de categoría es obligatorio" });
    }

    const id = await upsertMaterialCategoria(nombre);
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialCategoria" SET "descripcionAyuda" = COALESCE($1, "descripcionAyuda") WHERE "id" = $2`,
      descripcionAyuda,
      id
    );
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "descripcionAyuda", "grafoAyuda", "creadoEn" FROM "MaterialCategoria" WHERE "id" = $1 LIMIT 1`,
      id
    );
    res.json(rows?.[0] || { id, nombre });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-categories/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda);
    if (!nombre) {
      return res.status(400).json({ error: "El nuevo nombre de categoría es obligatorio" });
    }

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre" FROM "MaterialCategoria" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) {
      return res.status(404).json({ error: "Categoría no encontrada" });
    }
    const oldName = String(existing.nombre || "").trim().toUpperCase();

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      const catRows: any[] = await tx.$queryRawUnsafe(
        `UPDATE "MaterialCategoria"
         SET "nombre" = $1,
             "descripcionAyuda" = COALESCE($3, "descripcionAyuda")
         WHERE "id" = $2
         RETURNING *`,
        nombre,
        id,
        (descripcionAyuda || buildCategoryHelpDescription(nombre))
      );

      await tx.$executeRawUnsafe(
        `UPDATE "Material"
         SET "categoria" = $1
         WHERE "categoriaId" = $2
            OR UPPER(TRIM(COALESCE("categoria", ''))) = $3`,
        nombre,
        id,
        oldName
      );

      return catRows?.[0] || null;
    });

    res.json(updated);
  } catch (e: any) {
    if (String(e?.message || "").includes("duplicate key value")) {
      return res.status(409).json({ error: "Ya existe una categoría con ese nombre" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-categories/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const usageRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "Material" WHERE "categoriaId" = $1`,
      id
    );
    const familiesRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "MaterialFamiliaTecnica" WHERE "categoriaId" = $1`,
      id
    );
    const usage = Number(usageRows?.[0]?.total || 0);
    const linkedFamilies = Number(familiesRows?.[0]?.total || 0);

    if (usage > 0 || linkedFamilies > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: categoría en uso (${usage} insumos, ${linkedFamilies} familias).`,
      });
    }

    await (prisma as any).$executeRawUnsafe(`DELETE FROM "MaterialCategoria" WHERE "id" = $1`, id);
    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-families", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT f."id", f."nombre", f."categoriaId", c."nombre" AS "categoriaNombre", f."descripcionAyuda", f."grafoAyuda", f."creadoEn",
              COALESCE(mu."total", 0)::int AS "usageCount",
              COALESCE(sf."total", 0)::int AS "subfamiliesCount"
       FROM "MaterialFamiliaTecnica" f
       LEFT JOIN "MaterialCategoria" c ON c."id" = f."categoriaId"
       LEFT JOIN (
         SELECT "familiaTecnicaId", COUNT(*) AS "total"
         FROM "Material"
         GROUP BY "familiaTecnicaId"
       ) mu ON mu."familiaTecnicaId" = f."id"
       LEFT JOIN (
         SELECT "familiaId", COUNT(*) AS "total"
         FROM "MaterialSubfamiliaTecnica"
         GROUP BY "familiaId"
       ) sf ON sf."familiaId" = f."id"
       ORDER BY f."nombre" ASC`
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-families", async (req, res) => {
  try {
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda) || `Familia técnica ${nombre || ''} para organizar materiales de comportamiento similar.`;
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!nombre) return res.status(400).json({ error: "El nombre de familia es obligatorio" });

    let categoriaId: string | null = req.body?.categoriaId ? String(req.body.categoriaId).trim() : null;
    const categoriaNombre = normalizeOptionalUpperText(req.body?.categoriaNombre);
    if (!categoriaId && categoriaNombre) {
      categoriaId = await upsertMaterialCategoria(categoriaNombre);
    }

    const id = await upsertMaterialFamilia(nombre, categoriaId);
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialFamiliaTecnica" SET "descripcionAyuda" = COALESCE($1, "descripcionAyuda"), "grafoAyuda" = $2 WHERE "id" = $3`,
      descripcionAyuda,
      grafoAyuda,
      id
    );
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT f.*, c."nombre" AS "categoriaNombre"
       FROM "MaterialFamiliaTecnica" f
       LEFT JOIN "MaterialCategoria" c ON c."id" = f."categoriaId"
       WHERE f."id" = $1 LIMIT 1`,
      id
    );
    res.json(rows?.[0] || { id, nombre, categoriaId });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-families/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda);
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!nombre) return res.status(400).json({ error: "El nuevo nombre de familia es obligatorio" });

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre" FROM "MaterialFamiliaTecnica" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) return res.status(404).json({ error: "Familia técnica no encontrada" });
    const oldName = String(existing.nombre || "").trim().toUpperCase();

    let categoriaId: string | null = req.body?.categoriaId ? String(req.body.categoriaId).trim() : null;
    const categoriaNombre = normalizeOptionalUpperText(req.body?.categoriaNombre);
    if (!categoriaId && categoriaNombre) {
      categoriaId = await upsertMaterialCategoria(categoriaNombre);
    }

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      const famRows: any[] = await tx.$queryRawUnsafe(
        `UPDATE "MaterialFamiliaTecnica"
         SET "nombre" = $1,
             "categoriaId" = COALESCE($2, "categoriaId"),
             "descripcionAyuda" = COALESCE($4, "descripcionAyuda"),
             "grafoAyuda" = COALESCE($5, "grafoAyuda")
         WHERE "id" = $3
         RETURNING *`,
        nombre,
        categoriaId,
        id,
        descripcionAyuda,
        grafoAyuda
      );

      await tx.$executeRawUnsafe(
        `UPDATE "Material"
         SET "familiaTecnica" = $1,
             "familiaTecnicaId" = $2
         WHERE "familiaTecnicaId" = $2
            OR UPPER(TRIM(COALESCE("familiaTecnica", ''))) = $3`,
        nombre,
        id,
        oldName
      );

      return famRows?.[0] || null;
    });

    res.json(updated);
  } catch (e: any) {
    if (String(e?.message || "").includes("duplicate key value")) {
      return res.status(409).json({ error: "Ya existe una familia con ese nombre" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-families/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const usageRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "Material" WHERE "familiaTecnicaId" = $1`,
      id
    );
    const subRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "MaterialSubfamiliaTecnica" WHERE "familiaId" = $1`,
      id
    );
    const usage = Number(usageRows?.[0]?.total || 0);
    const linkedSub = Number(subRows?.[0]?.total || 0);

    if (usage > 0 || linkedSub > 0) {
      return res.status(409).json({
        error: `No se puede eliminar: familia en uso (${usage} insumos, ${linkedSub} subfamilias).`,
      });
    }

    await (prisma as any).$executeRawUnsafe(`DELETE FROM "MaterialFamiliaTecnica" WHERE "id" = $1`, id);
    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-subfamilies", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT s."id", s."nombre", s."familiaId", f."nombre" AS "familiaNombre", s."descripcionAyuda", s."grafoAyuda", s."creadoEn",
              COALESCE(mu."total", 0)::int AS "usageCount"
       FROM "MaterialSubfamiliaTecnica" s
       LEFT JOIN "MaterialFamiliaTecnica" f ON f."id" = s."familiaId"
       LEFT JOIN (
         SELECT "subfamiliaTecnicaId", COUNT(*) AS "total"
         FROM "Material"
         GROUP BY "subfamiliaTecnicaId"
       ) mu ON mu."subfamiliaTecnicaId" = s."id"
       ORDER BY s."nombre" ASC`
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-subfamilies", async (req, res) => {
  try {
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda) || `Subfamilia técnica ${nombre || ''} para especificar una clasificación más fina del material.`;
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!nombre) return res.status(400).json({ error: "El nombre de subfamilia es obligatorio" });

    let familiaId: string | null = req.body?.familiaId ? String(req.body.familiaId).trim() : null;
    const familiaNombre = normalizeOptionalUpperText(req.body?.familiaNombre);
    if (!familiaId && familiaNombre) {
      familiaId = await upsertMaterialFamilia(familiaNombre, null);
    }

    const id = await upsertMaterialSubfamilia(nombre, familiaId);
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialSubfamiliaTecnica" SET "descripcionAyuda" = COALESCE($1, "descripcionAyuda"), "grafoAyuda" = $2 WHERE "id" = $3`,
      descripcionAyuda,
      grafoAyuda,
      id
    );
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT s.*, f."nombre" AS "familiaNombre"
       FROM "MaterialSubfamiliaTecnica" s
       LEFT JOIN "MaterialFamiliaTecnica" f ON f."id" = s."familiaId"
       WHERE s."id" = $1 LIMIT 1`,
      id
    );
    res.json(rows?.[0] || { id, nombre, familiaId });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-subfamilies/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const nombre = normalizeOptionalUpperText(req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda);
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!nombre) return res.status(400).json({ error: "El nuevo nombre de subfamilia es obligatorio" });

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre" FROM "MaterialSubfamiliaTecnica" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) return res.status(404).json({ error: "Subfamilia técnica no encontrada" });
    const oldName = String(existing.nombre || "").trim().toUpperCase();

    let familiaId: string | null = req.body?.familiaId ? String(req.body.familiaId).trim() : null;
    const familiaNombre = normalizeOptionalUpperText(req.body?.familiaNombre);
    if (!familiaId && familiaNombre) {
      familiaId = await upsertMaterialFamilia(familiaNombre, null);
    }

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      const subRows: any[] = await tx.$queryRawUnsafe(
        `UPDATE "MaterialSubfamiliaTecnica"
         SET "nombre" = $1,
             "familiaId" = COALESCE($2, "familiaId"),
             "descripcionAyuda" = COALESCE($4, "descripcionAyuda"),
             "grafoAyuda" = COALESCE($5, "grafoAyuda")
         WHERE "id" = $3
         RETURNING *`,
        nombre,
        familiaId,
        id,
        descripcionAyuda,
        grafoAyuda
      );

      await tx.$executeRawUnsafe(
        `UPDATE "Material"
         SET "subfamiliaTecnica" = $1,
             "subfamiliaTecnicaId" = $2
         WHERE "subfamiliaTecnicaId" = $2
            OR UPPER(TRIM(COALESCE("subfamiliaTecnica", ''))) = $3`,
        nombre,
        id,
        oldName
      );

      return subRows?.[0] || null;
    });

    res.json(updated);
  } catch (e: any) {
    if (String(e?.message || "").includes("duplicate key value")) {
      return res.status(409).json({ error: "Ya existe una subfamilia con ese nombre" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-subfamilies/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const usageRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "Material" WHERE "subfamiliaTecnicaId" = $1`,
      id
    );
    const usage = Number(usageRows?.[0]?.total || 0);
    if (usage > 0) {
      return res.status(409).json({ error: `No se puede eliminar: subfamilia en uso por ${usage} insumo(s).` });
    }

    await (prisma as any).$executeRawUnsafe(`DELETE FROM "MaterialSubfamiliaTecnica" WHERE "id" = $1`, id);
    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-roles", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT r."id", r."codigo", r."nombre", r."descripcionAyuda", r."grafoAyuda", r."creadoEn",
              COALESCE(mu."total", 0)::int AS "usageCount"
       FROM "MaterialRolReceta" r
       LEFT JOIN (
         SELECT "rolRecetaSugeridoId", COUNT(*) AS "total"
         FROM "Material"
         GROUP BY "rolRecetaSugeridoId"
       ) mu ON mu."rolRecetaSugeridoId" = r."id"
       ORDER BY r."codigo" ASC`
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-roles", async (req, res) => {
  try {
    const codigo = normalizeRolRecetaSugerido(req.body?.codigo || req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda) || `Rol de receta ${codigo || ''} en el cálculo y composición del sistema.`;
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!codigo) return res.status(400).json({ error: "El código de rol es obligatorio" });

    const id = await upsertMaterialRol(codigo);
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "MaterialRolReceta" SET "descripcionAyuda" = COALESCE($1, "descripcionAyuda"), "grafoAyuda" = $2 WHERE "id" = $3`,
      descripcionAyuda,
      grafoAyuda,
      id
    );
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "codigo", "nombre", "descripcionAyuda", "grafoAyuda", "creadoEn" FROM "MaterialRolReceta" WHERE "id" = $1 LIMIT 1`,
      id
    );
    res.json(rows?.[0] || { id, codigo, nombre: codigo });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-roles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const codigo = normalizeRolRecetaSugerido(req.body?.codigo || req.body?.nombre);
    const descripcionAyuda = normalizeOptionalHelpText(req.body?.descripcionAyuda);
    const grafoAyuda = normalizeOptionalHelpText(req.body?.grafoAyuda);
    if (!codigo) return res.status(400).json({ error: "El nuevo código de rol es obligatorio" });

    const existingRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "codigo" FROM "MaterialRolReceta" WHERE "id" = $1 LIMIT 1`,
      id
    );
    const existing = existingRows?.[0];
    if (!existing) return res.status(404).json({ error: "Rol receta no encontrado" });
    const oldCode = String(existing.codigo || "").trim().toUpperCase();

    const updated = await (prisma as any).$transaction(async (tx: any) => {
      const rolRows: any[] = await tx.$queryRawUnsafe(
        `UPDATE "MaterialRolReceta"
         SET "codigo" = $1,
             "nombre" = $1,
             "descripcionAyuda" = COALESCE($3, "descripcionAyuda"),
             "grafoAyuda" = COALESCE($4, "grafoAyuda")
         WHERE "id" = $2
         RETURNING *`,
        codigo,
        id,
        descripcionAyuda,
        grafoAyuda
      );

      await tx.$executeRawUnsafe(
        `UPDATE "Material"
         SET "rolRecetaSugerido" = $1,
             "rolRecetaSugeridoId" = $2
         WHERE "rolRecetaSugeridoId" = $2
            OR UPPER(TRIM(COALESCE("rolRecetaSugerido", ''))) = $3`,
        codigo,
        id,
        oldCode
      );

      return rolRows?.[0] || null;
    });

    res.json(updated);
  } catch (e: any) {
    if (String(e?.message || "").includes("duplicate key value")) {
      return res.status(409).json({ error: "Ya existe un rol con ese código" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-roles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const usageRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "Material" WHERE "rolRecetaSugeridoId" = $1`,
      id
    );
    const usage = Number(usageRows?.[0]?.total || 0);
    if (usage > 0) {
      return res.status(409).json({ error: `No se puede eliminar: rol en uso por ${usage} insumo(s).` });
    }

    await (prisma as any).$executeRawUnsafe(`DELETE FROM "MaterialRolReceta" WHERE "id" = $1`, id);
    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/materials", async (req, res) => {
  try {
    const includeMarked = String(req.query?.includeMarked || "").trim() === "1";
    const materials = await (prisma as any).material.findMany({
      where: includeMarked
        ? undefined
        : {
            marcadoParaBorrar: false,
            activo: true,
          },
      include: {
        distribuidores: {
          include: { distribuidor: true },
        },
      },
    });
    const normalizedMaterials = materials.map((material: any) => ({
      ...material,
      distribuidores: Array.isArray(material?.distribuidores)
        ? material.distribuidores.map((s: any) => ({
            ...s,
            precioUnitario: Number(s?.precioCompraUSD || 0),
          }))
        : [],
    }));
    res.json(normalizedMaterials);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Export de insumos para Excel/CSV (persistido en logs/exports + descarga)
app.get("/api/export/materials", async (req, res) => {
  try {
    const format = String(req.query?.format || "xlsx").trim().toLowerCase();
    if (!["xlsx", "csv"].includes(format)) {
      return res.status(400).json({ error: "Formato invalido. Usa format=xlsx o format=csv" });
    }

    const rows: any[] = await (prisma as any).material.findMany({
      where: {
        activo: true,
        marcadoParaBorrar: false,
      },
      orderBy: [{ categoria: "asc" }, { familiaTecnica: "asc" }, { subfamiliaTecnica: "asc" }, { nombre: "asc" }],
      include: {
        categoriaRef: true,
        familiaRef: true,
        subfamiliaRef: true,
        rolRecetaRef: true,
      },
    });

    const exportRows = rows.map((m: any) => ({
      id: String(m.id || ""),
      nombre: String(m.nombre || ""),
      marca: String(m.marca || ""),
      categoria: String(m.categoria || ""),
      categoriaId: String(m.categoriaId || ""),
      familiaTecnica: String(m.familiaTecnica || ""),
      familiaTecnicaId: String(m.familiaTecnicaId || ""),
      subfamiliaTecnica: String(m.subfamiliaTecnica || ""),
      subfamiliaTecnicaId: String(m.subfamiliaTecnicaId || ""),
      rolRecetaSugerido: String(m.rolRecetaSugerido || ""),
      rolRecetaSugeridoId: String(m.rolRecetaSugeridoId || ""),
      unidadComercial: String(m.unidadComercial || ""),
      contenidoNeto: Number(m.contenidoNeto || 0),
      unidadMedida: String(m.unidadMedida || ""),
      rendimientoTeorico: Number(m.rendimientoTeorico || 0),
      precioReferencial: Number(m.precioReferencial || 0),
      activo: Boolean(m.activo),
    }));

    const summaryByCategory = new Map<string, number>();
    for (const item of exportRows) {
      const key = item.categoria || "SIN_CATEGORIA";
      summaryByCategory.set(key, (summaryByCategory.get(key) || 0) + 1);
    }

    const timestamp = buildExportTimestamp();
    const exportsDir = await ensureExportsDir();

    if (format === "csv") {
      const headers = Object.keys(exportRows[0] || {
        id: "",
        nombre: "",
        marca: "",
        categoria: "",
        categoriaId: "",
        familiaTecnica: "",
        familiaTecnicaId: "",
        subfamiliaTecnica: "",
        subfamiliaTecnicaId: "",
        rolRecetaSugerido: "",
        rolRecetaSugeridoId: "",
        unidadComercial: "",
        contenidoNeto: "",
        unidadMedida: "",
        rendimientoTeorico: "",
        precioReferencial: "",
        activo: "",
      });

      const lines = [headers.join(",")];
      for (const item of exportRows) {
        lines.push(headers.map((h) => csvEscape((item as any)[h])).join(","));
      }
      const csvContent = lines.join("\n");
      const fileName = `insumos-categorias-${timestamp}.csv`;
      const filePath = path.join(exportsDir, fileName);

      await fs.writeFile(filePath, csvContent, "utf8");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename=\"${fileName}\"`);
      return res.send(csvContent);
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = "DALCA-METRIX";
    wb.created = new Date();

    const ws = wb.addWorksheet("Insumos");
    ws.columns = [
      { header: "ID", key: "id", width: 38 },
      { header: "Nombre", key: "nombre", width: 36 },
      { header: "Marca", key: "marca", width: 20 },
      { header: "Categoria", key: "categoria", width: 30 },
      { header: "Familia Tecnica", key: "familiaTecnica", width: 24 },
      { header: "Subfamilia Tecnica", key: "subfamiliaTecnica", width: 28 },
      { header: "Rol", key: "rolRecetaSugerido", width: 20 },
      { header: "Unidad", key: "unidadComercial", width: 14 },
      { header: "Contenido Neto", key: "contenidoNeto", width: 16 },
      { header: "Unidad Medida", key: "unidadMedida", width: 16 },
      { header: "Rendimiento", key: "rendimientoTeorico", width: 14 },
      { header: "Precio Referencial", key: "precioReferencial", width: 18 },
      { header: "Activo", key: "activo", width: 10 },
    ];

    ws.addRows(exportRows);
    ws.views = [{ state: "frozen", ySplit: 1 }];
    ws.autoFilter = {
      from: "A1",
      to: "M1",
    };
    ws.getRow(1).font = { bold: true };

    const wsSummary = wb.addWorksheet("Resumen");
    wsSummary.columns = [
      { header: "Categoria", key: "categoria", width: 36 },
      { header: "Cantidad", key: "cantidad", width: 14 },
    ];
    wsSummary.getRow(1).font = { bold: true };
    for (const [categoria, cantidad] of Array.from(summaryByCategory.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
      wsSummary.addRow({ categoria, cantidad });
    }
    wsSummary.addRow({ categoria: "TOTAL", cantidad: exportRows.length });

    const buffer = await wb.xlsx.writeBuffer();
    const fileName = `insumos-categorias-${timestamp}.xlsx`;
    const filePath = path.join(exportsDir, fileName);
    await fs.writeFile(filePath, Buffer.from(buffer));

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=\"${fileName}\"`);
    return res.send(Buffer.from(buffer));
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo exportar insumos" });
  }
});

function buildStandaloneBudgetCode() {
  return `PRES-${buildExportTimestamp()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
}

async function getStandaloneBudgetById(id: string) {
  const headerRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT b.*, p."nombre" AS "proyectoNombre"
     FROM "PresupuestoStandalone" b
     LEFT JOIN "Proyecto" p ON p."id" = b."proyectoId"
     WHERE b."id" = $1
     LIMIT 1`,
    id
  );

  const header = headerRows?.[0];
  if (!header) return null;

  const itemRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT *
     FROM "PresupuestoStandaloneItem"
     WHERE "presupuestoId" = $1
     ORDER BY "orden" ASC, "creadoEn" ASC`,
    id
  );

  return {
    ...header,
    items: itemRows,
  };
}

// Exportar un presupuesto standalone (CSV | XLSX)
app.get("/api/export/budget/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    const format = String(req.query?.format || "xlsx").trim().toLowerCase();
    if (!["xlsx", "csv"].includes(format)) {
      return res.status(400).json({ error: "Formato invalido. Usa format=xlsx o format=csv" });
    }

    const budget = await getStandaloneBudgetById(id);
    if (!budget) return res.status(404).json({ error: "Presupuesto no encontrado" });

    const items = Array.isArray(budget.items) ? budget.items : [];
    const exportRows = items.map((it: any) => ({
      id: String(it.id || ""),
      tipoItem: String(it.tipoItem || "MATERIAL"),
      nombreMaterial: String(it.nombreMaterial || ""),
      categoria: String(it.categoria || ""),
      unidad: String(it.unidad || ""),
      cantidad: Number(it.cantidad || 0),
      precioUnitarioBase: Number(it.precioUnitarioBase || 0),
      descuentoPct: Number(it.descuentoPct || 0),
      precioUnitarioFinal: Number(it.precioUnitarioFinal || 0),
      importe: Number(it.importe || 0),
      orden: Number(it.orden || 0),
    }));

    const timestamp = buildExportTimestamp();
    const exportsDir = await ensureExportsDir();

    const fileBase = `presupuesto-${String(budget.codigo || budget.id)}-${timestamp}`;

    if (format === "csv") {
      // Build CSV using the 'orden' field as '#' (first column) and remove 'categoria'
      const headers = [
        '#',
        'tipoItem',
        'nombreMaterial',
        'unidad',
        'cantidad',
        'precioUnitarioBase',
        'descuentoPct',
        'precioUnitarioFinal',
        'importe',
      ];
      const lines = [headers.join(',')];
      for (let i = 0; i < exportRows.length; i++) {
        const row = exportRows[i];
        const seq = (row.orden && Number.isFinite(Number(row.orden)) && Number(row.orden) > 0) ? String(row.orden) : String(i + 1);
        const vals = [
          seq,
          csvEscape(row.tipoItem),
          csvEscape(row.nombreMaterial),
          csvEscape(row.unidad),
          String(row.cantidad),
          String(row.precioUnitarioBase),
          String(row.descuentoPct),
          String(row.precioUnitarioFinal),
          String(row.importe),
        ];
        lines.push(vals.join(','));
      }

      // append empty line and summary rows (Subtotal, IVA, Total)
      const colsCount = headers.length;
      const summaryRow = (label: string, value: any) => {
        const cells = Array(colsCount).fill('');
        // put label in the 'nombreMaterial' column (index 2)
        cells[2] = csvEscape(label);
        // put value in the 'importe' column (index 8)
        cells[8] = csvEscape(Number(value || 0).toFixed(2));
        return cells.join(',');
      };
      lines.push('');
      lines.push(summaryRow('Subtotal', budget.subtotal || 0));
      lines.push(summaryRow('IVA', budget.ivaMonto || 0));
      lines.push(summaryRow('Total', budget.total || 0));

      const csvContent = lines.join('\n');
      const fileName = `${fileBase}.csv`;
      const filePath = path.join(exportsDir, fileName);
      await fs.writeFile(filePath, csvContent, 'utf8');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=\"${fileName}\"`);
      return res.send(csvContent);
    }

    // XLSX
    const wb = new ExcelJS.Workbook();
    wb.creator = 'DALCA-METRIX';
    wb.created = new Date();

    const ws = wb.addWorksheet('Items');
    // Columns: use 'orden' as first column named '#' and remove Categoria/Orden duplicate
    ws.columns = [
      { header: '#', key: 'orden', width: 6 },
      { header: 'Tipo', key: 'tipoItem', width: 16 },
      { header: 'Nombre', key: 'nombreMaterial', width: 48 },
      { header: 'Unidad', key: 'unidad', width: 12 },
      { header: 'Cantidad', key: 'cantidad', width: 12 },
      { header: 'Precio Base', key: 'precioUnitarioBase', width: 14 },
      { header: 'Desc %', key: 'descuentoPct', width: 10 },
      { header: 'Precio Final', key: 'precioUnitarioFinal', width: 14 },
      { header: 'Importe', key: 'importe', width: 14 },
    ];

    // add rows using the stored 'orden' when present, otherwise fallback to index+1
    const excelRows = exportRows.map((r: any, i: number) => ({
      orden: (r.orden && Number.isFinite(Number(r.orden)) && Number(r.orden) > 0) ? r.orden : i + 1,
      tipoItem: r.tipoItem,
      nombreMaterial: r.nombreMaterial,
      unidad: r.unidad,
      cantidad: r.cantidad,
      precioUnitarioBase: r.precioUnitarioBase,
      descuentoPct: r.descuentoPct,
      precioUnitarioFinal: r.precioUnitarioFinal,
      importe: r.importe,
    }));
    ws.addRows(excelRows);
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.getRow(1).font = { bold: true };

    const wsSummary = wb.addWorksheet('Resumen');
    wsSummary.columns = [
      { header: "Campo", key: "campo", width: 36 },
      { header: "Valor", key: "valor", width: 24 },
    ];
    wsSummary.getRow(1).font = { bold: true };
    wsSummary.addRow({ campo: 'Codigo', valor: budget.codigo || budget.id });
    wsSummary.addRow({ campo: 'Nombre', valor: budget.nombre || '' });
    wsSummary.addRow({ campo: 'Proyecto', valor: budget.proyectoNombre || budget.proyectoId || '' });
    const summarySubtotalRow = wsSummary.addRow({ campo: 'Subtotal', valor: Number(budget.subtotal || 0) });
    const summaryDescuentoRow = wsSummary.addRow({ campo: 'Descuento', valor: Number(budget.descuentoTotal || 0) });
    const summaryIvaRow = wsSummary.addRow({ campo: 'IVA', valor: Number(budget.ivaMonto || 0) });
    const summaryTotalRow = wsSummary.addRow({ campo: 'Total', valor: Number(budget.total || 0) });

    // Make subtotal, IVA and total bold in the Resumen sheet
    summarySubtotalRow.font = { bold: true };
    summaryIvaRow.font = { bold: true };
    summaryTotalRow.font = { bold: true };

    // Append summary rows at the bottom of the Items sheet as well (and make them bold)
    ws.addRow([]);
    const itemsSubtotalRow = ws.addRow({ nombreMaterial: 'Subtotal', importe: Number(budget.subtotal || 0) });
    const itemsIvaRow = ws.addRow({ nombreMaterial: 'IVA', importe: Number(budget.ivaMonto || 0) });
    const itemsTotalRow = ws.addRow({ nombreMaterial: 'Total', importe: Number(budget.total || 0) });
    itemsSubtotalRow.font = { bold: true };
    itemsIvaRow.font = { bold: true };
    itemsTotalRow.font = { bold: true };

    const buffer = await wb.xlsx.writeBuffer();
    const fileName = `${fileBase}.xlsx`;
    const filePath = path.join(exportsDir, fileName);
    await fs.writeFile(filePath, Buffer.from(buffer));

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename=\"${fileName}\"`);
    return res.send(Buffer.from(buffer));
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo exportar presupuesto" });
  }
});
// Presupuestos standalone (CRUD + relacion opcional con Proyecto)
app.get("/api/budgets", async (req, res) => {
  try {
    const projectId = toSafeText(req.query?.projectId);
    const rows: any[] = projectId
      ? await (prisma as any).$queryRawUnsafe(
          `SELECT b.*, p."nombre" AS "proyectoNombre", COALESCE(i."count", 0)::int AS "itemsCount"
           FROM "PresupuestoStandalone" b
           LEFT JOIN "Proyecto" p ON p."id" = b."proyectoId"
           LEFT JOIN (
             SELECT "presupuestoId", COUNT(*) AS "count"
             FROM "PresupuestoStandaloneItem"
             GROUP BY "presupuestoId"
           ) i ON i."presupuestoId" = b."id"
           WHERE b."proyectoId" = $1
           ORDER BY b."actualizadoEn" DESC`,
          projectId
        )
      : await (prisma as any).$queryRawUnsafe(
          `SELECT b.*, p."nombre" AS "proyectoNombre", COALESCE(i."count", 0)::int AS "itemsCount"
           FROM "PresupuestoStandalone" b
           LEFT JOIN "Proyecto" p ON p."id" = b."proyectoId"
           LEFT JOIN (
             SELECT "presupuestoId", COUNT(*) AS "count"
             FROM "PresupuestoStandaloneItem"
             GROUP BY "presupuestoId"
           ) i ON i."presupuestoId" = b."id"
           ORDER BY b."actualizadoEn" DESC`
        );

    return res.json(rows);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudieron listar presupuestos" });
  }
});

app.get("/api/budgets/:id", async (req, res) => {
  try {
    const budget = await getStandaloneBudgetById(String(req.params.id || ""));
    if (!budget) return res.status(404).json({ error: "Presupuesto no encontrado" });
    return res.json(budget);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo obtener presupuesto" });
  }
});

app.post("/api/budgets", async (req, res) => {
  try {
    const nombre = toSafeText(req.body?.nombre);
    if (!nombre) return res.status(400).json({ error: "El nombre del presupuesto es obligatorio" });

    const proyectoId = toSafeText(req.body?.proyectoId) || null;
    const aplicaIva = req.body?.aplicaIva === undefined ? true : Boolean(req.body?.aplicaIva);
    const ivaPct = Math.max(0, toSafeNumber(req.body?.ivaPct, 16));
    const moneda = toSafeText(req.body?.moneda || "USD") || "USD";
    const observaciones = toSafeText(req.body?.observaciones || "");
    const estado = toSafeText(req.body?.estado || "BORRADOR") || "BORRADOR";
    const items = normalizeStandaloneBudgetItems(req.body?.items || []);
    const totals = computeStandaloneBudgetTotals(items, aplicaIva, ivaPct);
    const id = randomUUID();

    await (prisma as any).$transaction(async (tx: any) => {
      // Obtain sequential correlativo from DB sequence
      const seqRows: any[] = await tx.$queryRawUnsafe(`SELECT nextval('presupuesto_standalone_correlativo_seq') as v`);
      const correlativo = Number(seqRows?.[0]?.v || 0);
      const codigo = String(String(correlativo).padStart(8, '0'));

      await tx.$executeRawUnsafe(
        `INSERT INTO "PresupuestoStandalone"
         ("id", "codigo", "correlativo", "nombre", "proyectoId", "moneda", "aplicaIva", "ivaPct", "subtotal", "descuentoTotal", "ivaMonto", "total", "observaciones", "estado", "actualizadoEn")
         VALUES
         ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())`,
        id,
        codigo,
        correlativo,
        nombre,
        proyectoId,
        moneda,
        aplicaIva,
        ivaPct,
        totals.subtotal,
        totals.descuentoTotal,
        totals.ivaMonto,
        totals.total,
        observaciones,
        estado
      );

      for (const item of items) {
        await tx.$executeRawUnsafe(
          `INSERT INTO "PresupuestoStandaloneItem"
           ("id", "presupuestoId", "tipoItem", "materialId", "nombreMaterial", "categoria", "unidad", "cantidad", "precioUnitarioBase", "descuentoPct", "precioUnitarioFinal", "importe", "orden")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          randomUUID(),
          id,
          item.tipoItem,
          item.materialId || null,
          item.nombreMaterial,
          item.categoria || null,
          item.unidad || null,
          item.cantidad,
          item.precioUnitarioBase,
          item.descuentoPct,
          item.precioUnitarioFinal,
          item.importe,
          item.orden
        );
      }
    });

    const created = await getStandaloneBudgetById(id);
    return res.status(201).json(created);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo crear presupuesto" });
  }
});

app.put("/api/budgets/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    const existing = await getStandaloneBudgetById(id);
    if (!existing) return res.status(404).json({ error: "Presupuesto no encontrado" });

    const nombre = toSafeText(req.body?.nombre || existing.nombre);
    if (!nombre) return res.status(400).json({ error: "El nombre del presupuesto es obligatorio" });

    const proyectoId = toSafeText(req.body?.proyectoId) || null;
    const aplicaIva = req.body?.aplicaIva === undefined ? Boolean(existing.aplicaIva) : Boolean(req.body?.aplicaIva);
    const ivaPct = Math.max(0, toSafeNumber(req.body?.ivaPct, Number(existing.ivaPct || 16)));
    const moneda = toSafeText(req.body?.moneda || existing.moneda || "USD") || "USD";
    const observaciones = toSafeText(req.body?.observaciones || "");
    const estado = toSafeText(req.body?.estado || existing.estado || "BORRADOR") || "BORRADOR";
    const items = normalizeStandaloneBudgetItems(req.body?.items || []);
    const totals = computeStandaloneBudgetTotals(items, aplicaIva, ivaPct);

    await (prisma as any).$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(
        `UPDATE "PresupuestoStandalone"
         SET "nombre" = $2,
             "proyectoId" = $3,
             "moneda" = $4,
             "aplicaIva" = $5,
             "ivaPct" = $6,
             "subtotal" = $7,
             "descuentoTotal" = $8,
             "ivaMonto" = $9,
             "total" = $10,
             "observaciones" = $11,
             "estado" = $12,
             "actualizadoEn" = NOW()
         WHERE "id" = $1`,
        id,
        nombre,
        proyectoId,
        moneda,
        aplicaIva,
        ivaPct,
        totals.subtotal,
        totals.descuentoTotal,
        totals.ivaMonto,
        totals.total,
        observaciones,
        estado
      );

      await tx.$executeRawUnsafe(`DELETE FROM "PresupuestoStandaloneItem" WHERE "presupuestoId" = $1`, id);

      for (const item of items) {
        await tx.$executeRawUnsafe(
          `INSERT INTO "PresupuestoStandaloneItem"
           ("id", "presupuestoId", "tipoItem", "materialId", "nombreMaterial", "categoria", "unidad", "cantidad", "precioUnitarioBase", "descuentoPct", "precioUnitarioFinal", "importe", "orden")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          randomUUID(),
          id,
          item.tipoItem,
          item.materialId || null,
          item.nombreMaterial,
          item.categoria || null,
          item.unidad || null,
          item.cantidad,
          item.precioUnitarioBase,
          item.descuentoPct,
          item.precioUnitarioFinal,
          item.importe,
          item.orden
        );
      }
    });

    const updated = await getStandaloneBudgetById(id);
    return res.json(updated);
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo actualizar presupuesto" });
  }
});

app.delete("/api/budgets/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    const existing = await getStandaloneBudgetById(id);
    if (!existing) return res.status(404).json({ error: "Presupuesto no encontrado" });

    await (prisma as any).$executeRawUnsafe(`DELETE FROM "PresupuestoStandalone" WHERE "id" = $1`, id);
    return res.json({ success: true, id });
  } catch (e: any) {
    return res.status(500).json({ error: e?.message || "No se pudo eliminar presupuesto" });
  }
});

// 5b. Create Material
app.post("/api/materials", async (req, res) => {
  try {
    const data = req.body;
    const materialTecnicoId = data?.materialTecnicoId
      ? String(data.materialTecnicoId).trim()
      : "";
    const normalizedInputName = normalizeMaterialName(data?.nombre);
    const taxonomy = await resolveMaterialTaxonomyReferences(data);

    if (!normalizedInputName) {
      return res.status(400).json({ error: "El nombre del producto es obligatorio" });
    }

    if (!taxonomy.categoria) {
      return res.status(400).json({ error: "La categoria del insumo es obligatoria" });
    }

    const existingMaterials = await (prisma as any).material.findMany({
      select: { id: true, nombre: true },
    });

    const duplicated = existingMaterials.find(
      (material: any) => normalizeMaterialName(material?.nombre) === normalizedInputName
    );

    if (duplicated) {
      return res.status(409).json({
        error: `Ya existe un producto con ese nombre: ${duplicated.nombre}`,
      });
    }

    const maxOrderRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COALESCE(MAX("ordenCatalogo"), 0) AS max_order FROM "Material"`
    );
    const maxOrder = Number(maxOrderRows?.[0]?.max_order || 0);

    const resolvedRole = taxonomy.rolRecetaSugerido || data?.rolRecetaSugerido || "";
    const normalizedResolvedRole = String(resolvedRole || "").trim().toUpperCase();
    const resolvedBaseDependencyIdRaw = String(data?.dependeDeMaterialBaseId || "").trim();
    const resolvedBaseDependencyId = resolvedBaseDependencyIdRaw ? resolvedBaseDependencyIdRaw : null;

    if (normalizedResolvedRole === "BASE" && resolvedBaseDependencyId) {
      return res
        .status(400)
        .json({ error: "Un insumo BASE no debe tener dependencia asignada" });
    }

    if (resolvedBaseDependencyId) {
      const parent = await (prisma as any).material.findUnique({
        where: { id: resolvedBaseDependencyId },
        select: { id: true, activo: true, marcadoParaBorrar: true },
      });
      if (!parent) {
        return res.status(400).json({ error: "El insumo base seleccionado no existe" });
      }
      if (parent.activo === false || parent.marcadoParaBorrar === true) {
        return res
          .status(409)
          .json({ error: "El insumo base seleccionado está inactivo o marcado para borrar" });
      }
    }

    if (materialTecnicoId) {
      const mtRows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "id" FROM "MaterialTecnico" WHERE "id" = $1 LIMIT 1`,
        materialTecnicoId
      );
      const mtExists = Array.isArray(mtRows) && mtRows.length > 0;

      if (!mtExists) {
        return res.status(400).json({
          error: "El material tecnico seleccionado no existe",
        });
      }
    }

    const material = await (prisma as any).material.create({
      data: {
        ...data,
        marca: normalizeCatalogLabel(data?.marca),
        unidadComercial: normalizeCatalogLabel(data?.unidadComercial),
        materialTecnicoId: materialTecnicoId || null,
        prioridadProveedor: normalizePrioridadProveedor(data?.prioridadProveedor),
        precioReferencial:
          data?.precioReferencial === undefined || data?.precioReferencial === null || data?.precioReferencial === ""
            ? null
            : Number(data.precioReferencial),
        contenidoNeto: Number(data.contenidoNeto),
        unidadMedida: normalizeUnidadMedida(data?.unidadMedida),
        pesoBruto: Number(data.pesoBruto),
        rendimientoTeorico: data.rendimientoTeorico
          ? Number(data.rendimientoTeorico)
          : null,
        tipoRendimiento: normalizeTipoRendimiento(data.tipoRendimiento),
        desperdicioSugerido: Number(data.desperdicioSugerido || 0.05),
        categoria: taxonomy.categoria,
        categoriaId: taxonomy.categoriaId,
        familiaTecnica: taxonomy.familiaTecnica,
        familiaTecnicaId: taxonomy.familiaTecnicaId,
        subfamiliaTecnica: taxonomy.subfamiliaTecnica,
        subfamiliaTecnicaId: taxonomy.subfamiliaTecnicaId,
        rolRecetaSugerido: taxonomy.rolRecetaSugerido,
        rolRecetaSugeridoId: taxonomy.rolRecetaSugeridoId,
        dependeDeMaterialBaseId: normalizedResolvedRole === "BASE" ? null : resolvedBaseDependencyId,
        tiposDependenciaPermitidos: normalizeTiposDependenciaPermitidos(
          data.tiposDependenciaPermitidos
        ),
        ordenCatalogo:
          data?.ordenCatalogo === undefined || data?.ordenCatalogo === null || data?.ordenCatalogo === ""
            ? maxOrder + 10
            : Math.max(0, Math.floor(Number(data.ordenCatalogo) || 0)),
        activo: true,
        marcadoParaBorrar: false,
        fechaMarcadoBorrado: null,
      },
    });
    res.json(material);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/materials/reorder", async (req, res) => {
  try {
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];

    if (!updates.length) {
      return res.status(400).json({ error: "No se recibieron cambios de orden" });
    }

    const normalized = updates
      .map((item: any) => ({
        id: String(item?.id || "").trim(),
        ordenCatalogo: Math.max(0, Math.floor(Number(item?.ordenCatalogo) || 0)),
      }))
      .filter((item: any) => !!item.id);

    if (!normalized.length) {
      return res.status(400).json({ error: "No hay IDs válidos para reordenar" });
    }

    const runReorderTransaction = async () => {
      await (prisma as any).$transaction(
        normalized.map((item: any) =>
          (prisma as any).material.update({
            where: { id: item.id },
            data: { ordenCatalogo: item.ordenCatalogo },
          })
        ),
        {
          // Valores más tolerantes para UX de drag&drop (ráfagas de reordenamiento)
          maxWait: 15_000,
          timeout: 60_000,
        }
      );
    };

    try {
      await runReorderTransaction();
    } catch (e: any) {
      const msg = String(e?.message || e);
      // Prisma puede fallar con: "Unable to start a transaction in the given time" cuando el pool está ocupado.
      if (/Unable to start a transaction/i.test(msg)) {
        await new Promise((r) => setTimeout(r, 250));
        await runReorderTransaction();
      } else {
        throw e;
      }
    }

    res.json({ success: true, updated: normalized.length });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 5c. List Materiales Tecnicos (MVP experto)
app.get("/api/technical-materials", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT mt."id", mt."nombre", mt."categoria", mt."descripcion",
              mt."funcionTecnicaId", ft."nombre" AS "funcionTecnicaNombre",
              mt."unidadBaseId", u."nombre" AS "unidadBaseNombre", u."simbolo" AS "unidadBaseSimbolo"
       FROM "MaterialTecnico" mt
       LEFT JOIN "FuncionTecnica" ft ON ft."id" = mt."funcionTecnicaId"
       LEFT JOIN "Unidad" u ON u."id" = mt."unidadBaseId"
       ORDER BY mt."nombre" ASC`
    );

    res.json(
      rows.map((row: any) => ({
        id: String(row.id),
        nombre: String(row.nombre),
        categoria: row.categoria || null,
        descripcion: row.descripcion || null,
        funcionTecnicaId: row.funcionTecnicaId || null,
        funcionTecnicaNombre: row.funcionTecnicaNombre || null,
        unidadBaseId: row.unidadBaseId || null,
        unidadBaseNombre: row.unidadBaseNombre || null,
        unidadBaseSimbolo: row.unidadBaseSimbolo || null,
      }))
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 5d. List unidades base (MVP experto)
app.get("/api/units", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "simbolo", "tipo"
       FROM "Unidad"
       ORDER BY "tipo" ASC, "nombre" ASC`
    );

    res.json(
      rows.map((row: any) => ({
        id: String(row.id),
        nombre: String(row.nombre),
        simbolo: String(row.simbolo),
        tipo: String(row.tipo),
      }))
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 5e. Recomendacion experta (D2 MVP): restricciones duras + scoring
app.post("/api/expert/recommendation", async (req, res) => {
  try {
    const topN = Math.max(1, Math.min(10, Number(req.body?.topN || 3)));
    const diagnosticoInput = {
      proyectoId: req.body?.proyectoId || null,
      tipoSuperficie: req.body?.tipoSuperficie || null,
      trafico: normalizeLevel(req.body?.trafico),
      exposicionUV: normalizeLevel(req.body?.exposicionUV),
      exposicionAgua: normalizeLevel(req.body?.exposicionAgua),
      exposicionQuimica: normalizeLevel(req.body?.exposicionQuimica),
      temperatura: req.body?.temperatura !== undefined ? Number(req.body?.temperatura) : null,
      humedad: req.body?.humedad !== undefined ? Number(req.body?.humedad) : null,
      pendiente: req.body?.pendiente !== undefined ? Number(req.body?.pendiente) : null,
    };

    const diagnosticoId = randomUUID();
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "Diagnostico" ("id", "proyectoId", "tipoSuperficie", "trafico", "exposicionUV", "exposicionAgua", "exposicionQuimica", "temperatura", "humedad", "pendiente")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      diagnosticoId,
      diagnosticoInput.proyectoId,
      diagnosticoInput.tipoSuperficie,
      diagnosticoInput.trafico || null,
      diagnosticoInput.exposicionUV || null,
      diagnosticoInput.exposicionAgua || null,
      diagnosticoInput.exposicionQuimica || null,
      diagnosticoInput.temperatura,
      diagnosticoInput.humedad,
      diagnosticoInput.pendiente
    );

    const sistemas: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "descripcion", "categoria", "nivelTrafico", "exposicionUV", "exposicionQuimica", "exposicionAgua", COALESCE("prioridad", 100) AS prioridad
       FROM "SistemaConstructivo"`
    );

    const reglas: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "condicion", "pesoScore", "sistemaConstructivoId", "prioridad"
       FROM "ReglaTecnica"
       WHERE "activa" = TRUE
       ORDER BY "prioridad" ASC`
    );

    const reqTraffic = mapTrafficLevel(diagnosticoInput.trafico);
    const reqUV = mapExposureLevel(diagnosticoInput.exposicionUV);
    const reqQuimica = mapExposureLevel(diagnosticoInput.exposicionQuimica);
    const reqAgua = mapExposureLevel(diagnosticoInput.exposicionAgua);

    const evaluated = sistemas.map((sistema: any) => {
      const systemTraffic = mapTrafficLevel(sistema.nivelTrafico);
      const systemUV = mapExposureLevel(sistema.exposicionUV);
      const systemQuimica = mapExposureLevel(sistema.exposicionQuimica);
      const systemAgua = mapExposureLevel(sistema.exposicionAgua);

      const restriccionesNoCumplidas: string[] = [];

      if (reqTraffic > 0 && systemTraffic > 0 && systemTraffic < reqTraffic) {
        restriccionesNoCumplidas.push("nivelTrafico");
      }
      if (reqUV > 0 && systemUV > 0 && systemUV < reqUV) {
        restriccionesNoCumplidas.push("exposicionUV");
      }
      if (reqQuimica > 0 && systemQuimica > 0 && systemQuimica < reqQuimica) {
        restriccionesNoCumplidas.push("exposicionQuimica");
      }
      if (reqAgua > 0 && systemAgua > 0 && systemAgua < reqAgua) {
        restriccionesNoCumplidas.push("exposicionAgua");
      }

      const descartado = restriccionesNoCumplidas.length > 0;

      let score = 0;
      const reglasAplicadas: Array<{ id: string; nombre: string; peso: number }> = [];

      if (!descartado) {
        // Mejor prioridad (numero menor) suma mas.
        const prioridad = Number(sistema.prioridad || 100);
        score += Math.max(0, 25 - prioridad);

        for (const regla of reglas) {
          if (regla.sistemaConstructivoId && String(regla.sistemaConstructivoId) !== String(sistema.id)) {
            continue;
          }

          const condicion = regla.condicion || {};
          if (evalRuleCondition(condicion, diagnosticoInput)) {
            const peso = Number(regla.pesoScore || 0);
            score += peso;
            reglasAplicadas.push({
              id: String(regla.id),
              nombre: String(regla.nombre || "Regla"),
              peso,
            });
          }
        }
      }

      return {
        sistemaId: String(sistema.id),
        nombre: String(sistema.nombre || "Sistema"),
        categoria: sistema.categoria || null,
        scoreTotal: Number(score),
        descartado,
        restriccionesNoCumplidas,
        reglasAplicadas,
      };
    });

    const validation = runTechnicalValidation(diagnosticoInput, sistemas);
    const blockedByValidation = new Set(validation.blockedSystems);

    for (const item of evaluated) {
      if (blockedByValidation.has(item.sistemaId)) {
        item.descartado = true;
        if (!item.restriccionesNoCumplidas.includes("validacionTecnica")) {
          item.restriccionesNoCumplidas.push("validacionTecnica");
        }
      }
    }

    const validos = evaluated
      .filter((item: any) => !item.descartado)
      .sort((a: any, b: any) => b.scoreTotal - a.scoreTotal)
      .slice(0, topN);

    const descartados = evaluated.filter((item: any) => item.descartado);

    res.json({
      diagnosticoId,
      proyectoId: diagnosticoInput.proyectoId,
      topN,
      validacionTecnica: {
        allowApu: validation.allowApu,
        errores: validation.issues.filter((i) => i.severity === "ERROR"),
        warnings: validation.issues.filter((i) => i.severity === "WARNING"),
        info: validation.issues.filter((i) => i.severity === "INFO"),
        blockedSystems: validation.blockedSystems,
      },
      recomendados: validos,
      descartados,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// D8: descomposicion por capas de un sistema constructivo
app.get("/api/systems/:id/layers", async (req, res) => {
  try {
    const systemRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "descripcion", "categoria"
       FROM "SistemaConstructivo"
       WHERE "id" = $1
       LIMIT 1`,
      req.params.id
    );

    if (!systemRows[0]) {
      return res.status(404).json({ error: "Sistema constructivo no encontrado" });
    }

    const layers = await getSystemLayers(req.params.id);
    res.json({
      system: {
        id: String(systemRows[0].id),
        nombre: String(systemRows[0].nombre),
        descripcion: systemRows[0].descripcion || null,
        categoria: systemRows[0].categoria || null,
      },
      layers,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/expert/system-breakdown", async (req, res) => {
  try {
    const sistemaId = String(req.body?.sistemaId || "").trim();
    if (!sistemaId) {
      return res.status(400).json({ error: "sistemaId es requerido" });
    }

    const area = Number(req.body?.area || 0);
    const perimetro = Number(req.body?.perimetro || 0);
    const variables = req.body?.variables && typeof req.body.variables === "object" ? req.body.variables : {};

    const layers = await getSystemLayers(sistemaId);
    if (layers.length === 0) {
      return res.status(404).json({ error: "El sistema no tiene capas configuradas" });
    }

    const scope: Record<string, number> = {
      ResultadoBase: Number.isFinite(area) ? area : 0,
      Area: Number.isFinite(area) ? area : 0,
      Perimetro: Number.isFinite(perimetro) ? perimetro : 0,
    };

    for (const [key, value] of Object.entries(variables)) {
      const n = Number(value);
      if (Number.isFinite(n)) {
        scope[key] = n;
      }
    }

    const breakdown = layers.map((layer: any) => {
      const cantidad = evaluateExpressionWithScope(String(layer.formulaConsumo || "ResultadoBase"), scope);
      return {
        ...layer,
        cantidad,
      };
    });

    res.json({
      sistemaId,
      scope,
      capas: breakdown,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// D7: diagnosticos expertos por proyecto
app.get("/api/projects/:id/expert/diagnostics", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT d."id", d."proyectoId", d."tipoSuperficie", d."trafico", d."exposicionUV", d."exposicionAgua", d."exposicionQuimica",
              d."temperatura", d."humedad", d."pendiente", d."creadoEn",
              COUNT(et."id")::int AS "tracesCount"
       FROM "Diagnostico" d
       LEFT JOIN "ExpertDecisionTrace" et ON et."diagnosticoId" = d."id"
       WHERE d."proyectoId" = $1
       GROUP BY d."id"
       ORDER BY d."creadoEn" DESC
       LIMIT 50`,
      req.params.id
    );

    res.json(
      rows.map((row: any) => ({
        id: String(row.id),
        proyectoId: String(row.proyectoId),
        tipoSuperficie: row.tipoSuperficie || null,
        trafico: row.trafico || null,
        exposicionUV: row.exposicionUV || null,
        exposicionAgua: row.exposicionAgua || null,
        exposicionQuimica: row.exposicionQuimica || null,
        temperatura: row.temperatura,
        humedad: row.humedad,
        pendiente: row.pendiente,
        creadoEn: row.creadoEn,
        tracesCount: Number(row.tracesCount || 0),
      }))
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message || "No se pudieron listar diagnosticos por proyecto" });
  }
});

// 5g. D4: validacion tecnica pre-APU (ERROR/WARNING/INFO)
app.post("/api/expert/technical-validation", async (req, res) => {
  try {
    const diagnosticoInput = {
      trafico: normalizeLevel(req.body?.trafico),
      exposicionUV: normalizeLevel(req.body?.exposicionUV),
      exposicionAgua: normalizeLevel(req.body?.exposicionAgua),
      exposicionQuimica: normalizeLevel(req.body?.exposicionQuimica),
      temperatura: req.body?.temperatura !== undefined ? Number(req.body?.temperatura) : null,
      humedad: req.body?.humedad !== undefined ? Number(req.body?.humedad) : null,
      pendiente: req.body?.pendiente !== undefined ? Number(req.body?.pendiente) : null,
      espesor: req.body?.espesor !== undefined ? Number(req.body?.espesor) : null,
      espesorMm: req.body?.espesorMm !== undefined ? Number(req.body?.espesorMm) : null,
    };

    const sistemas: any[] = Array.isArray(req.body?.systems)
      ? req.body.systems
      : await (prisma as any).$queryRawUnsafe(
          `SELECT "id", "nombre", "nivelTrafico", "exposicionUV", "exposicionQuimica", "exposicionAgua"
           FROM "SistemaConstructivo"`
        );

    const validation = runTechnicalValidation(diagnosticoInput, sistemas);
    const materialTecnicoIds = collectMaterialTecnicoIdsFromRequest(req.body);
    const dependencyGraph = await getMaterialDependencyGraph(materialTecnicoIds);
    const compatibility = await evaluateMaterialCompatibility(materialTecnicoIds);

    res.json({
      allowApu: validation.allowApu,
      summary: {
        errors: validation.issues.filter((i) => i.severity === "ERROR").length,
        warnings: validation.issues.filter((i) => i.severity === "WARNING").length,
        info: validation.issues.filter((i) => i.severity === "INFO").length,
      },
      blockedSystems: validation.blockedSystems,
      issues: validation.issues,
      dependencyGraph,
      compatibilityErrors: compatibility.compatibilityErrors,
      compatibilityWarnings: compatibility.compatibilityWarnings,
    });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// 5h. D5: motor comercial (Premium/Balanceado/Economico)
app.post("/api/expert/commercial-options", async (req, res) => {
  try {
    const inputRequirements = Array.isArray(req.body?.requirements)
      ? req.body.requirements
      : Array.isArray(req.body?.materiales)
        ? req.body.materiales
        : [];

    const normalizedRequirements = inputRequirements.map((item: any, index: number) => ({
      id: String(item?.id || `req-${index + 1}`),
      materialId: item?.materialId ? String(item.materialId) : null,
      materialTecnicoId: item?.materialTecnicoId ? String(item.materialTecnicoId) : null,
      nombre: item?.nombre ? String(item.nombre) : null,
      categoria: item?.categoria ? String(item.categoria) : null,
      cantidad: Math.max(0, Number(item?.cantidad || 0)),
      unidad: item?.unidad ? String(item.unidad) : null,
    }));

    if (normalizedRequirements.length === 0) {
      const mtRows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "id", "nombre", "categoria"
         FROM "MaterialTecnico"
         ORDER BY "nombre" ASC`
      );

      for (const row of mtRows) {
        normalizedRequirements.push({
          id: `req-${String(row.id)}`,
          materialId: null,
          materialTecnicoId: String(row.id),
          nombre: String(row.nombre),
          categoria: row.categoria || null,
          cantidad: 1,
          unidad: null,
        });
      }
    }

    const allMaterials: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT
         m."id",
         m."nombre",
         m."marca",
         m."categoria",
         m."unidadComercial",
         m."materialTecnicoId",
         m."prioridadProveedor",
         m."precioReferencial",
         COALESCE(m."activo", TRUE) AS "activo",
         COALESCE(
           (
             SELECT MIN(NULLIF(s."precioCompraUSD", 0))
             FROM "Suministro" s
             WHERE s."materialId" = m."id" AND s."disponibilidad" = TRUE
           ),
           COALESCE(m."precioReferencial", 0),
           0
         ) AS "unitPrice"
       FROM "Material" m
       WHERE COALESCE(m."activo", TRUE) = TRUE`
    );

    const scenarios: Array<"PREMIUM" | "BALANCEADO" | "ECONOMICO"> = [
      "PREMIUM",
      "BALANCEADO",
      "ECONOMICO",
    ];

    const responseScenarios = scenarios.map((scenario) => {
      const lines = normalizedRequirements.map((requirement: any) => {
        const selection = resolveCommercialSelectionForScenario(
          scenario,
          requirement,
          allMaterials
        );

        const selected = selection.selected;
        const unitPrice = selected ? resolveMaterialUnitPrice(selected) : 0;
        const quantity = safeNumber(requirement.cantidad, 0);
        const subtotal = quantity * unitPrice;

        return {
          requirement: {
            id: requirement.id,
            materialId: requirement.materialId,
            materialTecnicoId: requirement.materialTecnicoId,
            nombre: requirement.nombre,
            categoria: requirement.categoria,
            cantidad: quantity,
            unidad: requirement.unidad,
          },
          selectedProduct: selected
            ? {
                id: String(selected.id),
                nombre: String(selected.nombre),
                marca: selected.marca || null,
                categoria: selected.categoria || null,
                materialTecnicoId: selected.materialTecnicoId || null,
                prioridadProveedor: selected.prioridadProveedor ?? null,
                unitPrice,
                quantity,
                subtotal,
              }
            : null,
          alternatives: selection.alternatives.map((alt: any) => ({
            id: String(alt.id),
            nombre: String(alt.nombre),
            marca: alt.marca || null,
            prioridadProveedor: alt.prioridadProveedor ?? null,
            unitPrice: resolveMaterialUnitPrice(alt),
          })),
          trace: selection.trace,
        };
      });

      const total = lines.reduce((acc: number, line: any) => acc + safeNumber(line?.selectedProduct?.subtotal, 0), 0);
      const unresolved = lines.filter((line: any) => !line.selectedProduct).length;

      return {
        scenario,
        policy: scenario === "PREMIUM"
          ? "100% Toxement cuando exista; fallback por prioridadProveedor"
          : scenario === "BALANCEADO"
            ? "Ponderacion prioridadProveedor/costo"
            : "Minimo costo compatible",
        total,
        unresolved,
        lines,
      };
    });

    res.json({
      requirementsCount: normalizedRequirements.length,
      scenarios: responseScenarios,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 5f. Motor D3: variables tecnicas por DAG + parser seguro
app.post("/api/expert/variables/compute", async (req, res) => {
  try {
    const area = Number(req.body?.area ?? 0);
    const espesor = Number(req.body?.espesor ?? 0);
    const aditivoPct = Number(req.body?.aditivoPct ?? 0.008);
    const dosificacion = String(req.body?.dosificacion || "1:3").trim();

    const dosificaciones: Record<string, { cementoPorM3: number; arenaPorM3: number }> = {
      "1:2": { cementoPorM3: 600, arenaPorM3: 1200 },
      "1:3": { cementoPorM3: 450, arenaPorM3: 1350 },
      "1:4": { cementoPorM3: 350, arenaPorM3: 1400 },
      "1:5": { cementoPorM3: 300, arenaPorM3: 1500 },
    };

    const dosif = dosificaciones[dosificacion] || dosificaciones["1:3"];

    const result = computeVariablesDAG({
      inputs: {
        Area: area,
        Espesor: espesor,
        CementoPorM3: dosif.cementoPorM3,
        ArenaPorM3: dosif.arenaPorM3,
        AditivoPct: aditivoPct,
      },
      variables: [
        { name: "VolumenMortero", formula: "Area * Espesor", unit: "m3" },
        { name: "CementoKg", formula: "VolumenMortero * CementoPorM3", unit: "kg" },
        { name: "ArenaKg", formula: "VolumenMortero * ArenaPorM3", unit: "kg" },
        { name: "AditivoKg", formula: "CementoKg * AditivoPct", unit: "kg" },
      ],
    });

    res.json({
      dosificacionAplicada: dosificacion in dosificaciones ? dosificacion : "1:3",
      inputs: {
        Area: area,
        Espesor: espesor,
        CementoPorM3: dosif.cementoPorM3,
        ArenaPorM3: dosif.arenaPorM3,
        AditivoPct: aditivoPct,
      },
      order: result.order,
      values: result.values,
      formulas: result.formulas,
    });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});

// 6. List Equipment (Tools)
app.get("/api/equipment", async (req, res) => {
  try {
    const equipment = await (prisma as any).equipo.findMany();
    res.json(
      equipment.map((item: any) => ({
        ...item,
        tarifaDiaria: Number(item?.tarifaDiaria ?? item?.costoDia ?? 0),
      }))
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/equipment", async (req, res) => {
  try {
    const { codigo, nombre, categoria, tarifaDiaria, costoDia, tipoPertenencia, descripcion } = req.body;

    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({ error: "El nombre de la herramienta/equipo es obligatorio" });
    }

    const resolvedTarifaDiaria = Number(
      tarifaDiaria !== undefined && tarifaDiaria !== null && tarifaDiaria !== ""
        ? tarifaDiaria
        : costoDia || 0
    );

    const created = await (prisma as any).equipo.create({
      data: {
        codigo: codigo ? String(codigo).trim() : null,
        nombre: String(nombre).trim(),
        categoria: categoria ? String(categoria).trim() : null,
        tarifaDiaria: resolvedTarifaDiaria,
        costoDia: resolvedTarifaDiaria,
        tipoPertenencia: tipoPertenencia ? String(tipoPertenencia).trim() : null,
        descripcion: descripcion ? String(descripcion).trim() : null,
      },
    });

    res.json({
      ...created,
      tarifaDiaria: Number(created?.tarifaDiaria ?? created?.costoDia ?? 0),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/equipment/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { codigo, nombre, categoria, tarifaDiaria, costoDia, tipoPertenencia, descripcion } = req.body;

    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({ error: "El nombre de la herramienta/equipo es obligatorio" });
    }

    const resolvedTarifaDiaria = Number(
      tarifaDiaria !== undefined && tarifaDiaria !== null && tarifaDiaria !== ""
        ? tarifaDiaria
        : costoDia || 0
    );

    const updated = await (prisma as any).equipo.update({
      where: { id },
      data: {
        codigo: codigo ? String(codigo).trim() : null,
        nombre: String(nombre).trim(),
        categoria: categoria ? String(categoria).trim() : null,
        tarifaDiaria: resolvedTarifaDiaria,
        costoDia: resolvedTarifaDiaria,
        tipoPertenencia: tipoPertenencia ? String(tipoPertenencia).trim() : null,
        descripcion: descripcion ? String(descripcion).trim() : null,
      },
    });

    res.json({
      ...updated,
      tarifaDiaria: Number(updated?.tarifaDiaria ?? updated?.costoDia ?? 0),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/equipment/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await (prisma as any).equipo.delete({ where: { id } });
    res.json({ message: "Herramienta/Equipo eliminado" });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 7. List Personal (Staff)
app.get("/api/personal", async (req, res) => {
  try {
    const personal = await listPersonalRows(prisma as any);
    res.json(personal);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 8. Create Personal
app.post("/api/personal", async (req, res) => {
  try {
    const {
      nombre,
      carnet,
      equipo,
      nivel,
      especialidadId,
      certificacion,
      puntuacion,
      costoDia,
    } = req.body;
    const cleanNombre = String(nombre || "").trim();
    if (!cleanNombre) {
      return res.status(400).json({ error: "El nombre es obligatorio" });
    }

    const cleanEquipo = String(equipo || "OPERATIVO").trim().toUpperCase() || "OPERATIVO";
    const cleanNivel = String(nivel || "JOURNEYMAN").trim().toUpperCase() || "JOURNEYMAN";
    const cleanCertificacion = certificacion ? String(certificacion).trim() : null;
    const cleanEspecialidadId = especialidadId ? String(especialidadId).trim() : null;
    const carnetFromRequest = normalizeCarnetInput(carnet);

    const txResult = await (prisma as any).$transaction(async (tx: any) => {
      let finalCarnet = carnetFromRequest;
      if (!finalCarnet) {
        const seqRows = await tx.$queryRawUnsafe(
          `SELECT nextval('personal_carnet_seq')::BIGINT AS seq`
        );
        const seq = Number(seqRows?.[0]?.seq || 1);
        finalCarnet = `DCS-${String(seq).padStart(4, "0")}`;
      } else {
        const parsed = Number(finalCarnet.replace("DCS-", ""));
        if (Number.isFinite(parsed) && parsed > 0) {
          await tx.$executeRawUnsafe(
            `SELECT setval('personal_carnet_seq', GREATEST((SELECT last_value FROM personal_carnet_seq), $1), true)`,
            parsed
          );
        }
      }

      const inserted = await tx.$queryRawUnsafe(
        `INSERT INTO "Personal" (
          "id",
          "nombre",
          "carnet",
          "equipo",
          "nivel",
          "especialidadId",
          "certificacion",
          "puntuacion",
          "costoDia",
          "disponible"
        ) VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          true
        )
        RETURNING "id"`,
        randomUUID(),
        cleanNombre,
        finalCarnet,
        cleanEquipo,
        cleanNivel,
        cleanEspecialidadId,
        cleanCertificacion,
        Number(puntuacion || 5),
        Number(costoDia || 0)
      );

      return {
        id: String(inserted?.[0]?.id || ""),
      };
    });

    const createdRows = await listPersonalRows(prisma as any, txResult.id);
    res.json(createdRows[0] || null);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 13. Especialidades (New)
app.get("/api/especialidades", async (req, res) => {
  try {
    const esp = await (prisma as any).especialidad.findMany();
    res.json(esp);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/especialidades", async (req, res) => {
  try {
    const { nombre, sector } = req.body;
    const esp = await (prisma as any).especialidad.create({
      data: { nombre, sector },
    });
    res.json(esp);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 10. List Distribuidores
app.get("/api/distribuidores", async (req, res) => {
  try {
    const dist = await (prisma as any).distribuidor.findMany();
    res.json(dist);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 11. Create Distribuidor
app.post("/api/distribuidores", async (req, res) => {
  try {
    console.log("📦 Creando distribuidor:", req.body);
    const data = req.body;

    // Validar campos requeridos
    if (!data.nombre) {
      console.error("❌ Error: Nombre es requerido");
      return res
        .status(400)
        .json({ error: "El nombre del distribuidor es requerido" });
    }

    const dist = await (prisma as any).distribuidor.create({ data });
    console.log("✅ Distribuidor creado:", dist);
    res.json(dist);
  } catch (e: any) {
    console.error("❌ Error creando distribuidor:", e);
    res.status(500).json({ error: e.message });
  }
});

// 11.1. Update Distribuidor
app.put("/api/distribuidores/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const dist = await (prisma as any).distribuidor.update({
      where: { id },
      data,
    });
    res.json(dist);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 11.2. Delete Distribuidor
app.delete("/api/distribuidores/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await (prisma as any).distribuidor.delete({
      where: { id },
    });
    res.json({ message: "Distribuidor eliminado" });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 12. Create Suministro (Link Material to Distribuidor with Price)
app.post("/api/suministros", async (req, res) => {
  try {
    const { materialId, distribuidorId, precioUnitario, precioCompraUSD, disponibilidad } =
      req.body;
    const resolvedPrecioUnitario = Number(
      precioUnitario !== undefined && precioUnitario !== null && precioUnitario !== ""
        ? precioUnitario
        : precioCompraUSD
    );
    const suministro = await (prisma as any).suministro.upsert({
      where: {
        materialId_distribuidorId: { materialId, distribuidorId },
      },
      update: {
        precioCompraUSD: resolvedPrecioUnitario,
        disponibilidad: !!disponibilidad,
        fechaUpdate: new Date(),
      },
      create: {
        materialId,
        distribuidorId,
        precioCompraUSD: resolvedPrecioUnitario,
        disponibilidad: !!disponibilidad,
      },
    });
    res.json({
      ...suministro,
      precioUnitario: Number(suministro?.precioCompraUSD || 0),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// 9. Link Material to Service Template (Motor V2)
app.post("/api/templates/:id/materials", async (req, res) => {
  try {
    const { id } = req.params;
    const { materialId, formulaConsumo } = req.body;

    const material = await (prisma as any).material.findUnique({
      where: { id: String(materialId || "") },
      select: { id: true, nombre: true, activo: true, marcadoParaBorrar: true },
    });

    if (!material) {
      return res.status(404).json({ error: "Material no encontrado" });
    }

    if (material.activo === false || material.marcadoParaBorrar === true) {
      return res.status(409).json({
        error: `El insumo ${material.nombre} está marcado para borrar/inactivo y no puede usarse en plantillas.`,
      });
    }

    const insumo = await (prisma as any).templateInsumo.create({
      data: {
        templateId: id,
        materialId,
        formulaConsumo: formulaConsumo || "ResultadoBase",
      },
      include: { material: true },
    });
    res.json(insumo);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- CATALOG MANAGEMENT ---

// Update Material
app.put("/api/materials/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const {
      nombre,
      marca,
      descripcion,
      unidadComercial,
      categoria,
      familiaTecnica,
      subfamiliaTecnica,
      rolRecetaSugerido,
      tiposDependenciaPermitidos,
      dependeDeMaterialBaseId,
      contenidoNeto,
      unidadMedida,
      materialTecnicoId,
      prioridadProveedor,
      precioReferencial,
      pesoBruto,
      tipoRendimiento,
      rendimientoTeorico,
      desperdicioSugerido,
    } = req.body;
    const taxonomy = await resolveMaterialTaxonomyReferences(req.body);
    const normalizedMaterialTecnicoId =
      materialTecnicoId === undefined || materialTecnicoId === null || String(materialTecnicoId).trim() === ""
        ? null
        : String(materialTecnicoId).trim();

    const normalizedInputName = normalizeMaterialName(nombre);

    if (!normalizedInputName) {
      return res.status(400).json({ error: "El nombre del producto es obligatorio" });
    }

    const existingMaterials = await (prisma as any).material.findMany({
      where: { id: { not: id } },
      select: { id: true, nombre: true },
    });

    const duplicated = existingMaterials.find(
      (material: any) => normalizeMaterialName(material?.nombre) === normalizedInputName
    );

    if (duplicated) {
      return res.status(409).json({
        error: `Ya existe un producto con ese nombre: ${duplicated.nombre}`,
      });
    }

    const resolvedRole = taxonomy.rolRecetaSugerido || rolRecetaSugerido || "";
    const normalizedResolvedRole = String(resolvedRole || "").trim().toUpperCase();

    const resolvedBaseDependencyIdRaw = String(dependeDeMaterialBaseId || req.body?.dependeDeMaterialBaseId || "").trim();
    const resolvedBaseDependencyId = resolvedBaseDependencyIdRaw ? resolvedBaseDependencyIdRaw : null;

    if (resolvedBaseDependencyId && resolvedBaseDependencyId === String(id)) {
      return res.status(400).json({ error: "Un insumo no puede depender de sí mismo" });
    }

    if (normalizedResolvedRole === "BASE" && resolvedBaseDependencyId) {
      return res.status(400).json({ error: "Un insumo BASE no debe tener dependencia asignada" });
    }

    if (resolvedBaseDependencyId) {
      const parent = await (prisma as any).material.findUnique({
        where: { id: resolvedBaseDependencyId },
        select: { id: true, activo: true, marcadoParaBorrar: true },
      });
      if (!parent) {
        return res.status(400).json({ error: "El insumo base seleccionado no existe" });
      }
      if (parent.activo === false || parent.marcadoParaBorrar === true) {
        return res.status(409).json({ error: "El insumo base seleccionado está inactivo o marcado para borrar" });
      }
    }

    if (normalizedMaterialTecnicoId) {
      const mtRows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "id" FROM "MaterialTecnico" WHERE "id" = $1 LIMIT 1`,
        normalizedMaterialTecnicoId
      );
      const mtExists = Array.isArray(mtRows) && mtRows.length > 0;

      if (!mtExists) {
        return res.status(400).json({
          error: "El material tecnico seleccionado no existe",
        });
      }
    }

    const updateData: Record<string, any> = {
      nombre,
      marca: normalizeCatalogLabel(marca),
      categoria: taxonomy.categoria || categoria,
      categoriaId: taxonomy.categoriaId,
      unidadComercial: normalizeCatalogLabel(unidadComercial),
      materialTecnicoId: normalizedMaterialTecnicoId,
      prioridadProveedor: normalizePrioridadProveedor(prioridadProveedor),
      precioReferencial:
        precioReferencial === undefined || precioReferencial === null || precioReferencial === ""
          ? null
          : Number(precioReferencial),
      unidadMedida: normalizeUnidadMedida(unidadMedida),
      familiaTecnica: taxonomy.familiaTecnica,
      familiaTecnicaId: taxonomy.familiaTecnicaId,
      subfamiliaTecnica: taxonomy.subfamiliaTecnica,
      subfamiliaTecnicaId: taxonomy.subfamiliaTecnicaId,
      rolRecetaSugerido: taxonomy.rolRecetaSugerido,
      rolRecetaSugeridoId: taxonomy.rolRecetaSugeridoId,
      dependeDeMaterialBaseId: normalizedResolvedRole === "BASE" ? null : resolvedBaseDependencyId,
      tiposDependenciaPermitidos: normalizeTiposDependenciaPermitidos(tiposDependenciaPermitidos),
      tipoRendimiento: normalizeTipoRendimiento(tipoRendimiento),
      rendimientoTeorico:
        rendimientoTeorico === undefined || rendimientoTeorico === null || rendimientoTeorico === ""
          ? null
          : Number(rendimientoTeorico),
    };

    if (descripcion !== undefined && descripcion !== null) {
      updateData.descripcion = String(descripcion);
    }
    if (contenidoNeto !== undefined && contenidoNeto !== null && contenidoNeto !== "") {
      updateData.contenidoNeto = Number(contenidoNeto);
    }
    if (pesoBruto !== undefined && pesoBruto !== null && pesoBruto !== "") {
      updateData.pesoBruto = Number(pesoBruto);
    }
    if (desperdicioSugerido !== undefined && desperdicioSugerido !== null && desperdicioSugerido !== "") {
      updateData.desperdicioSugerido = Number(desperdicioSugerido);
    }

    const entries = Object.entries(updateData).filter(([, value]) => value !== undefined);
    if (!entries.length) {
      return res.status(400).json({ error: "No hay campos válidos para actualizar" });
    }

    const setClauses: string[] = [];
    const params: any[] = [];
    for (const [column, value] of entries) {
      params.push(value);
      setClauses.push(`"${column}" = $${params.length}`);
    }
    params.push(id);

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `UPDATE "Material"
       SET ${setClauses.join(", ")}
       WHERE "id" = $${params.length}
       RETURNING *`,
      ...params
    );

    if (!rows?.length) {
      return res.status(404).json({ error: "Material no encontrado" });
    }

    res.json(rows[0]);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Delete Material
app.delete("/api/materials/:id", async (req, res) => {
  try {
    const materialId = String(req.params.id || "").trim();
    if (!materialId) {
      return res.status(400).json({ error: "ID de material inválido" });
    }

    const material = await (prisma as any).material.findUnique({
      where: { id: materialId },
      select: { id: true, nombre: true },
    });

    if (!material) {
      return res.status(404).json({ error: "Material no encontrado" });
    }

    const [templateInsumoCount, asignacionRecursoCount, suministroCount, templateDirectCount] =
      await Promise.all([
        (prisma as any).templateInsumo.count({ where: { materialId } }),
        (prisma as any).asignacionRecurso.count({ where: { materialId } }),
        (prisma as any).suministro.count({ where: { materialId } }),
        (prisma as any).actividadTemplate.count({ where: { materialId } }),
      ]);

    const inUseTotal =
      templateInsumoCount + asignacionRecursoCount + suministroCount + templateDirectCount;

    const marked = await (prisma as any).material.update({
      where: { id: materialId },
      data: {
        activo: false,
        marcadoParaBorrar: true,
        fechaMarcadoBorrado: new Date(),
      },
      select: {
        id: true,
        nombre: true,
        activo: true,
        marcadoParaBorrar: true,
        fechaMarcadoBorrado: true,
      },
    });

    res.json({
      success: true,
      softDeleted: true,
      material: marked,
      references: {
        templateInsumos: templateInsumoCount,
        taskAssignments: asignacionRecursoCount,
        supplierLinks: suministroCount,
        directTemplateLinks: templateDirectCount,
        total: inUseTotal,
      },
      message:
        inUseTotal > 0
          ? "Insumo marcado para borrar. Se conserva para historial pero queda bloqueado para nuevos usos y cálculos."
          : "Insumo marcado para borrar correctamente.",
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/materials/:id/restore", async (req, res) => {
  try {
    const materialId = String(req.params.id || "").trim();
    if (!materialId) {
      return res.status(400).json({ error: "ID de material inválido" });
    }

    const restored = await (prisma as any).material.update({
      where: { id: materialId },
      data: {
        activo: true,
        marcadoParaBorrar: false,
        fechaMarcadoBorrado: null,
      },
      select: {
        id: true,
        nombre: true,
        activo: true,
        marcadoParaBorrar: true,
      },
    });

    res.json({ success: true, material: restored, message: "Insumo restaurado desde papelera." });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- SPRINT 1: MATERIAL TECH ---

app.get("/api/material-tech", async (req, res) => {
  try {
    const search = String(req.query?.search || "").trim();
    const includeInactive = String(req.query?.includeInactive || "false").toLowerCase() === "true";

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT
         mt."id",
         mt."code",
         mt."nombre",
         mt."nombreGenerico",
         mt."categoria",
         mt."tipoInsumo",
         mt."baseQuimica",
         mt."densidad",
         mt."esKit",
         mt."activo",
         mt."descripcion",
         mt."funcionTecnicaId",
         ft."nombre" AS "funcionTecnicaNombre",
         mt."unidadBaseId",
         u."simbolo" AS "unidadBaseSimbolo",
         u."tipo" AS "unidadBaseTipo",
         mt."creadoEn"
       FROM "MaterialTecnico" mt
       LEFT JOIN "FuncionTecnica" ft ON ft."id" = mt."funcionTecnicaId"
       LEFT JOIN "Unidad" u ON u."id" = mt."unidadBaseId"
       WHERE ($1::boolean = TRUE OR COALESCE(mt."activo", TRUE) = TRUE)
         AND (
           $2::text = ''
           OR mt."nombre" ILIKE ('%' || $2 || '%')
           OR COALESCE(mt."nombreGenerico", '') ILIKE ('%' || $2 || '%')
           OR COALESCE(mt."code", '') ILIKE ('%' || $2 || '%')
           OR COALESCE(mt."categoria", '') ILIKE ('%' || $2 || '%')
         )
       ORDER BY mt."nombre" ASC`,
      includeInactive,
      search
    );

    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-tech", async (req, res) => {
  try {
    const data = req.body || {};
    const nombre = String(data?.nombre || "").trim();
    const categoria = String(data?.categoria || "").trim().toUpperCase();

    if (!nombre) {
      return res.status(400).json({ error: "El nombre tecnico es obligatorio" });
    }

    if (!categoria) {
      return res.status(400).json({ error: "La categoria tecnica es obligatoria" });
    }

    const rowId = randomUUID();
    const codeRaw = String(data?.code || "").trim().toUpperCase();
    const code = codeRaw || null;

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "MaterialTecnico"
        ("id", "code", "nombre", "nombreGenerico", "categoria", "tipoInsumo", "baseQuimica", "funcionTecnicaId", "unidadBaseId", "densidad", "esKit", "descripcion", "activo")
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, FALSE), $12, COALESCE($13, TRUE))
       RETURNING *`,
      rowId,
      code,
      nombre,
      data?.nombreGenerico ? String(data.nombreGenerico).trim() : null,
      categoria,
      normalizeTipoInsumo(data?.tipoInsumo),
      normalizeBaseQuimica(data?.baseQuimica),
      data?.funcionTecnicaId ? String(data.funcionTecnicaId).trim() : null,
      data?.unidadBaseId ? String(data.unidadBaseId).trim() : null,
      data?.densidad === undefined || data?.densidad === null || data?.densidad === "" ? null : Number(data.densidad),
      data?.esKit === true,
      data?.descripcion ? String(data.descripcion) : null,
      data?.activo === undefined ? true : data?.activo === true
    );

    res.json(rows?.[0] || null);
  } catch (e: any) {
    if (String(e?.message || "").includes("MaterialTecnico_nombre_key")) {
      return res.status(409).json({ error: "Ya existe un material tecnico con ese nombre" });
    }
    if (String(e?.message || "").includes("MaterialTecnico_code_key")) {
      return res.status(409).json({ error: "Ya existe un material tecnico con ese code" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/material-tech/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) {
      return res.status(400).json({ error: "ID invalido" });
    }

    const data = req.body || {};
    const nombre = String(data?.nombre || "").trim();
    const categoria = String(data?.categoria || "").trim().toUpperCase();

    if (!nombre) {
      return res.status(400).json({ error: "El nombre tecnico es obligatorio" });
    }

    if (!categoria) {
      return res.status(400).json({ error: "La categoria tecnica es obligatoria" });
    }

    const codeRaw = String(data?.code || "").trim().toUpperCase();
    const code = codeRaw || null;

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `UPDATE "MaterialTecnico"
       SET
         "code" = $2,
         "nombre" = $3,
         "nombreGenerico" = $4,
         "categoria" = $5,
         "tipoInsumo" = $6,
         "baseQuimica" = $7,
         "funcionTecnicaId" = $8,
         "unidadBaseId" = $9,
         "densidad" = $10,
         "esKit" = COALESCE($11, FALSE),
         "descripcion" = $12,
         "activo" = COALESCE($13, TRUE)
       WHERE "id" = $1
       RETURNING *`,
      id,
      code,
      nombre,
      data?.nombreGenerico ? String(data.nombreGenerico).trim() : null,
      categoria,
      normalizeTipoInsumo(data?.tipoInsumo),
      normalizeBaseQuimica(data?.baseQuimica),
      data?.funcionTecnicaId ? String(data.funcionTecnicaId).trim() : null,
      data?.unidadBaseId ? String(data.unidadBaseId).trim() : null,
      data?.densidad === undefined || data?.densidad === null || data?.densidad === "" ? null : Number(data.densidad),
      data?.esKit === true,
      data?.descripcion ? String(data.descripcion) : null,
      data?.activo === undefined ? true : data?.activo === true
    );

    if (!rows?.length) {
      return res.status(404).json({ error: "Material tecnico no encontrado" });
    }

    res.json(rows[0]);
  } catch (e: any) {
    if (String(e?.message || "").includes("MaterialTecnico_nombre_key")) {
      return res.status(409).json({ error: "Ya existe un material tecnico con ese nombre" });
    }
    if (String(e?.message || "").includes("MaterialTecnico_code_key")) {
      return res.status(409).json({ error: "Ya existe un material tecnico con ese code" });
    }
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-tech/:id/dependencies", async (req, res) => {
  try {
    const materialTecnicoId = String(req.params.id || "").trim();
    const materialTecnicoPadreId = String(req.body?.materialTecnicoPadreId || "").trim();
    if (!materialTecnicoId || !materialTecnicoPadreId) {
      return res.status(400).json({ error: "materialTecnicoId y materialTecnicoPadreId son obligatorios" });
    }

    if (materialTecnicoId === materialTecnicoPadreId) {
      return res.status(400).json({ error: "Un material tecnico no puede depender de si mismo" });
    }

    const fuenteCalculo = normalizeFuenteCalculo(req.body?.fuenteCalculo);
    const ratioMezcla = req.body?.ratioMezcla === undefined || req.body?.ratioMezcla === null || req.body?.ratioMezcla === ""
      ? null
      : Number(req.body.ratioMezcla);
    const orden = Math.max(0, Math.floor(Number(req.body?.orden) || 0));

    // Detectar ciclos antes de persistir la arista nueva (hijo -> padre).
    const currentGraph = await getMaterialDependencyGraph();
    const adjacency = new Map<string, string[]>();
    for (const node of currentGraph.nodes) adjacency.set(String(node.id), []);
    for (const edge of currentGraph.edges) {
      const arr = adjacency.get(String(edge.from)) || [];
      arr.push(String(edge.to));
      adjacency.set(String(edge.from), arr);
    }
    const arrNew = adjacency.get(materialTecnicoId) || [];
    arrNew.push(materialTecnicoPadreId);
    adjacency.set(materialTecnicoId, arrNew);

    const seen = new Set<string>();
    const stack = [materialTecnicoPadreId];
    let closesCycle = false;
    while (stack.length > 0) {
      const node = String(stack.pop());
      if (node === materialTecnicoId) {
        closesCycle = true;
        break;
      }
      if (seen.has(node)) continue;
      seen.add(node);
      const next = adjacency.get(node) || [];
      for (const n of next) stack.push(String(n));
    }

    if (closesCycle) {
      return res.status(409).json({
        error: "La dependencia propuesta crea un ciclo en el grafo de materiales tecnicos",
        dependencyGraph: {
          hasCycle: true,
          attemptedEdge: {
            from: materialTecnicoId,
            to: materialTecnicoPadreId,
            fuenteCalculo,
          },
        },
      });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "MaterialDependencia"
        ("id", "materialTecnicoId", "materialTecnicoPadreId", "fuenteCalculo", "ratioMezcla", "orden")
       VALUES
        ($1, $2, $3, $4, $5, $6)
       ON CONFLICT ("materialTecnicoId", "materialTecnicoPadreId", "fuenteCalculo") DO UPDATE
       SET "ratioMezcla" = EXCLUDED."ratioMezcla",
           "orden" = EXCLUDED."orden"
       RETURNING *`,
      randomUUID(),
      materialTecnicoId,
      materialTecnicoPadreId,
      fuenteCalculo,
      ratioMezcla,
      orden
    );

    res.json(rows?.[0] || null);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-tech/:id/dependencies", async (req, res) => {
  try {
    const materialTecnicoId = String(req.params.id || "").trim();
    if (!materialTecnicoId) {
      return res.status(400).json({ error: "ID de material tecnico invalido" });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT d."id", d."materialTecnicoId", d."materialTecnicoPadreId", d."fuenteCalculo", d."ratioMezcla", d."orden",
              mt."nombre" AS "materialNombre", mtp."nombre" AS "padreNombre"
       FROM "MaterialDependencia" d
       LEFT JOIN "MaterialTecnico" mt ON mt."id" = d."materialTecnicoId"
       LEFT JOIN "MaterialTecnico" mtp ON mtp."id" = d."materialTecnicoPadreId"
       WHERE d."materialTecnicoId" = $1 OR d."materialTecnicoPadreId" = $1
       ORDER BY d."orden" ASC, d."creadoEn" ASC`,
      materialTecnicoId
    );

    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-tech/:id/dependencies/:dependencyId", async (req, res) => {
  try {
    const materialTecnicoId = String(req.params.id || "").trim();
    const dependencyId = String(req.params.dependencyId || "").trim();
    if (!materialTecnicoId || !dependencyId) {
      return res.status(400).json({ error: "Parametros invalidos" });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `DELETE FROM "MaterialDependencia"
       WHERE "id" = $1 AND ("materialTecnicoId" = $2 OR "materialTecnicoPadreId" = $2)
       RETURNING "id"`,
      dependencyId,
      materialTecnicoId
    );

    if (!rows?.length) {
      return res.status(404).json({ error: "Dependencia no encontrada" });
    }

    res.json({ success: true, deletedId: dependencyId });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/material-tech/:id/compatibility", async (req, res) => {
  try {
    const materialTecnicoAId = String(req.params.id || "").trim();
    const materialTecnicoBId = String(req.body?.materialTecnicoBId || "").trim();
    if (!materialTecnicoAId || !materialTecnicoBId) {
      return res.status(400).json({ error: "materialTecnicoAId y materialTecnicoBId son obligatorios" });
    }

    if (materialTecnicoAId === materialTecnicoBId) {
      return res.status(400).json({ error: "La compatibilidad requiere dos materiales tecnicos distintos" });
    }

    const tipo = normalizeTipoCompatibilidad(req.body?.tipo);
    const regla = req.body?.regla ? String(req.body.regla) : null;
    const mensaje = req.body?.mensaje ? String(req.body.mensaje) : null;

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "MaterialCompatibilidad"
        ("id", "materialTecnicoAId", "materialTecnicoBId", "tipo", "regla", "mensaje")
       VALUES
        ($1, $2, $3, $4, $5, $6)
       ON CONFLICT ("materialTecnicoAId", "materialTecnicoBId") DO UPDATE
       SET "tipo" = EXCLUDED."tipo",
           "regla" = EXCLUDED."regla",
           "mensaje" = EXCLUDED."mensaje"
       RETURNING *`,
      randomUUID(),
      materialTecnicoAId,
      materialTecnicoBId,
      tipo,
      regla,
      mensaje
    );

    res.json(rows?.[0] || null);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/material-tech/:id/compatibility", async (req, res) => {
  try {
    const materialTecnicoId = String(req.params.id || "").trim();
    if (!materialTecnicoId) {
      return res.status(400).json({ error: "ID de material tecnico invalido" });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT c."id", c."materialTecnicoAId", c."materialTecnicoBId", c."tipo", c."regla", c."mensaje",
              a."nombre" AS "materialANombre", b."nombre" AS "materialBNombre"
       FROM "MaterialCompatibilidad" c
       LEFT JOIN "MaterialTecnico" a ON a."id" = c."materialTecnicoAId"
       LEFT JOIN "MaterialTecnico" b ON b."id" = c."materialTecnicoBId"
       WHERE c."materialTecnicoAId" = $1 OR c."materialTecnicoBId" = $1
       ORDER BY c."creadoEn" DESC`,
      materialTecnicoId
    );

    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/material-tech/:id/compatibility/:compatibilityId", async (req, res) => {
  try {
    const materialTecnicoId = String(req.params.id || "").trim();
    const compatibilityId = String(req.params.compatibilityId || "").trim();
    if (!materialTecnicoId || !compatibilityId) {
      return res.status(400).json({ error: "Parametros invalidos" });
    }

    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `DELETE FROM "MaterialCompatibilidad"
       WHERE "id" = $1 AND ("materialTecnicoAId" = $2 OR "materialTecnicoBId" = $2)
       RETURNING "id"`,
      compatibilityId,
      materialTecnicoId
    );

    if (!rows?.length) {
      return res.status(404).json({ error: "Registro de compatibilidad no encontrado" });
    }

    res.json({ success: true, deletedId: compatibilityId });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// --- PROJECT ENGINE ---

// Add Space to Project
app.post("/api/projects/:id/spaces", async (req, res) => {
  try {
    const { nombre, area, perimetro, ancho, largo, subGeometrias } = req.body;

    const segmentos = Array.isArray(subGeometrias) ? subGeometrias : [];
    const areaCalculadaDesdeSegmentos = segmentos.reduce((acc: number, seg: any) => {
      const largoSeg = parseFloat(String(seg?.largo ?? "0")) || 0;
      const anchoSeg = parseFloat(String(seg?.ancho ?? "0")) || 0;
      return acc + largoSeg * anchoSeg;
    }, 0);

    const areaFinal = areaCalculadaDesdeSegmentos > 0 ? areaCalculadaDesdeSegmentos : Number(area) || 0;
    const perimetroFinal = Number(perimetro) || 0;

    const space = await (prisma as any).espacio.create({
      data: {
        nombre,
        area: areaFinal,
        perimetro: perimetroFinal,
        ancho: ancho ? Number(ancho) : null,
        largo: largo ? Number(largo) : null,
        proyectoId: req.params.id,
      },
    });

    if (segmentos.length > 0) {
      await (prisma as any).$executeRawUnsafe(
        `UPDATE "Espacio" SET "subGeometrias" = $1::jsonb WHERE "id" = $2`,
        JSON.stringify(segmentos),
        space.id
      );
    }

    res.json(space);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Update Space
app.put("/api/spaces/:id", async (req, res) => {
  try {
    const { nombre, area, perimetro, ancho, largo, subGeometrias } = req.body;

    const segmentos = Array.isArray(subGeometrias) ? subGeometrias : [];
    const areaCalculadaDesdeSegmentos = segmentos.reduce((acc: number, seg: any) => {
      const largoSeg = parseFloat(String(seg?.largo ?? "0")) || 0;
      const anchoSeg = parseFloat(String(seg?.ancho ?? "0")) || 0;
      return acc + largoSeg * anchoSeg;
    }, 0);

    const areaFinal = areaCalculadaDesdeSegmentos > 0 ? areaCalculadaDesdeSegmentos : Number(area) || 0;
    const perimetroFinal = Number(perimetro) || 0;

    const space = await (prisma as any).espacio.update({
      where: { id: req.params.id },
      data: {
        nombre,
        area: areaFinal,
        perimetro: perimetroFinal,
        ancho: ancho ? Number(ancho) : null,
        largo: largo ? Number(largo) : null,
      },
    });

    if (segmentos.length > 0) {
      await (prisma as any).$executeRawUnsafe(
        `UPDATE "Espacio" SET "subGeometrias" = $1::jsonb WHERE "id" = $2`,
        JSON.stringify(segmentos),
        space.id
      );
    }

    res.json(space);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Get Space (including subGeometrias)
app.get("/api/spaces/:id", async (req, res) => {
  try {
    const [space]: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "nombre", "area", "perimetro", "ancho", "largo", "perimetroModificado", "subGeometrias"
       FROM "Espacio"
       WHERE "id" = $1`,
      req.params.id
    );

    if (!space) {
      return res.status(404).json({ error: "Espacio no encontrado" });
    }

    res.json(space);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Delete Space
app.delete("/api/spaces/:id", async (req, res) => {
  try {
    await (prisma as any).espacio.delete({
      where: { id: req.params.id },
    });
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Add Task to Space
app.post("/api/spaces/:id/tasks", async (req, res) => {
  try {
    const {
      nombre,
      duracionDias,
      templateId,
      templateVersionId,
      valoresDinamicos,
      parametrosOverride,
      variableVinculada,
      recursosAsignados,
      personalAsignado,
    } = req.body;

    const normalizeVariableKey = (value: any): string => {
      return (value || "")
        .toString()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    };

    const resolveDynamicVariableValueForCreate = (values: Record<string, any>, variableId: string) => {
      const directValue = values?.[variableId];
      if (directValue !== undefined && directValue !== null && directValue !== "") return directValue;

      const normalizedId = normalizeVariableKey(variableId);
      const normalizedValue = values?.[normalizedId];
      if (normalizedValue !== undefined && normalizedValue !== null && normalizedValue !== "") return normalizedValue;

      const aliases: Record<string, string[]> = {
        esp_min: ["espesor_minimo", "espesor_min", "espMin", "espesorMinimo"],
        esp_max: ["espesor_max", "espMax", "espesorMax"],
        espesor_minimo: ["esp_min", "espesor_min", "espMin", "espesorMinimo"],
        espesor_max: ["esp_max", "espMax", "espesorMax"],
      };

      const aliasKeys = aliases[normalizedId] || [];
      for (const aliasKey of aliasKeys) {
        const aliasDirect = values?.[aliasKey];
        if (aliasDirect !== undefined && aliasDirect !== null && aliasDirect !== "") return aliasDirect;

        const aliasNormalized = values?.[normalizeVariableKey(aliasKey)];
        if (aliasNormalized !== undefined && aliasNormalized !== null && aliasNormalized !== "") return aliasNormalized;
      }

      return undefined;
    };

    const parsedValoresDinamicos =
      typeof valoresDinamicos === "string"
        ? JSON.parse(valoresDinamicos || "{}")
        : (valoresDinamicos || {});

    const isClosed = await isProjectClosedBySpaceId(req.params.id);
    if (isClosed) {
      return res.status(409).json({
        error:
          "El presupuesto del proyecto está CERRADO. Debes crear una adenda/revisión antes de modificar tareas.",
      });
    }

    if (templateId) {
      const template = await (prisma as any).actividadTemplate.findUnique({
        where: { id: templateId },
        select: {
          id: true,
          nombre: true,
          variablesJSON: true,
          arquetipo: true,
          formulaVolumenBase: true,
          insumosDinamicos: {
            select: {
              materialId: true,
              formulaConsumo: true,
              material: {
                select: {
                  id: true,
                  nombre: true,
                  tipoRendimiento: true,
                  rendimientoTeorico: true,
                  unidadComercial: true,
                  unidadMedida: true,
                },
              },
            },
          },
        },
      });

      if (!template) {
        return res.status(404).json({ error: "Plantilla maestra no encontrada" });
      }

      let requiredVars: string[] = [];
      try {
        const raw =
          typeof template.variablesJSON === "string"
            ? JSON.parse(template.variablesJSON || "[]")
            : template.variablesJSON;
        if (Array.isArray(raw)) {
          requiredVars = raw
            .map((v: any) => (v?.id || "").toString().trim())
            .filter((id: string) => !!id);
        }
      } catch {
        requiredVars = [];
      }

      const missingVars = requiredVars.filter((varId) => {
        const value = resolveDynamicVariableValueForCreate(parsedValoresDinamicos, varId);
        return value === undefined || value === null || value === "";
      });

      if (missingVars.length > 0) {
        return res.status(400).json({
          error: `Faltan variables requeridas para la plantilla ${template.nombre}: ${missingVars.join(", ")}`,
          missingVars,
        });
      }

      const measurementErrors = validateTemplateSupplyMeasurementCoherence({
        arquetipo: template.arquetipo,
        insumosDinamicos: Array.isArray(template.insumosDinamicos) ? template.insumosDinamicos : [],
        materialById: new Map<string, any>(),
      });

      if (measurementErrors.length > 0) {
        return res.status(400).json({
          error: `Incoherencia dimensional en plantilla ${template.nombre}`,
          details: measurementErrors,
        });
      }
    }

    const resolvedTaskName = await resolveTaskName(nombre, templateId, req.params.id);

    const task = await (prisma as any).tarea.create({
      data: {
        nombre: resolvedTaskName,
        duracionDias: Number(duracionDias),
        espacioId: req.params.id,
        templateId,
        valoresDinamicos:
          typeof valoresDinamicos === "string"
            ? valoresDinamicos
            : JSON.stringify(parsedValoresDinamicos || {}),
      },
    });

    await syncTaskAssignments(task.id, recursosAsignados, personalAsignado, {
      espacioId: req.params.id,
      templateId: templateId || null,
      valoresDinamicos: parsedValoresDinamicos,
    });

    const resolvedTemplateVersionId =
      templateVersionId ||
      (templateId ? await getLatestTemplateVersionId(String(templateId)) : null);

    if (resolvedTemplateVersionId) {
      try {
        await (prisma as any).$executeRawUnsafe(
          `UPDATE "Tarea"
           SET "templateVersionId" = $2,
               "parametrosOverride" = $3::jsonb,
               "variableVinculada" = COALESCE($4, "variableVinculada")
           WHERE "id" = $1`,
          task.id,
          resolvedTemplateVersionId,
          JSON.stringify(parametrosOverride || parsedValoresDinamicos || {}),
          variableVinculada || null
        );
      } catch {
      }
    }

    const updatedCosts = await calculateSpaceApuCost(req.params.id);

    res.json({
      task,
      costos: {
        totalActividadCreada:
          updatedCosts.espacio.actividades.find((a) => a.tareaId === task.id)?.totalActividad || 0,
        totalUO: updatedCosts.totalUO,
        totalProyecto: updatedCosts.totalProyecto,
        proyectoId: updatedCosts.proyectoId,
      },
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Update Task in Space
app.put("/api/tasks/:id", async (req, res) => {
  try {
    const {
      nombre,
      duracionDias,
      templateId,
      templateVersionId,
      valoresDinamicos,
      parametrosOverride,
      variableVinculada,
      recursosAsignados,
      personalAsignado,
    } = req.body;

    const task = await (prisma as any).tarea.findUnique({
      where: { id: req.params.id },
      select: { id: true, espacioId: true },
    });

    if (!task) {
      return res.status(404).json({ error: "Actividad no encontrada" });
    }

    const normalizeVariableKey = (value: any): string => {
      return (value || "")
        .toString()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
    };

    const resolveDynamicVariableValueForUpdate = (values: Record<string, any>, variableId: string) => {
      const directValue = values?.[variableId];
      if (directValue !== undefined && directValue !== null && directValue !== "") return directValue;

      const normalizedId = normalizeVariableKey(variableId);
      const normalizedValue = values?.[normalizedId];
      if (normalizedValue !== undefined && normalizedValue !== null && normalizedValue !== "") return normalizedValue;

      const aliases: Record<string, string[]> = {
        esp_min: ["espesor_minimo", "espesor_min", "espMin", "espesorMinimo"],
        esp_max: ["espesor_max", "espMax", "espesorMax"],
        espesor_minimo: ["esp_min", "espesor_min", "espMin", "espesorMinimo"],
        espesor_max: ["esp_max", "espMax", "espesorMax"],
      };

      const aliasKeys = aliases[normalizedId] || [];
      for (const aliasKey of aliasKeys) {
        const aliasDirect = values?.[aliasKey];
        if (aliasDirect !== undefined && aliasDirect !== null && aliasDirect !== "") return aliasDirect;

        const aliasNormalized = values?.[normalizeVariableKey(aliasKey)];
        if (aliasNormalized !== undefined && aliasNormalized !== null && aliasNormalized !== "") return aliasNormalized;
      }

      return undefined;
    };

    const parsedValoresDinamicos =
      typeof valoresDinamicos === "string"
        ? JSON.parse(valoresDinamicos || "{}")
        : (valoresDinamicos || {});

    const isClosed = await isProjectClosedBySpaceId(task.espacioId);
    if (isClosed) {
      return res.status(409).json({
        error:
          "El presupuesto del proyecto está CERRADO. Debes crear una adenda/revisión antes de modificar tareas.",
      });
    }

    if (templateId) {
      const template = await (prisma as any).actividadTemplate.findUnique({
        where: { id: templateId },
        select: {
          id: true,
          nombre: true,
          variablesJSON: true,
          arquetipo: true,
          formulaVolumenBase: true,
          insumosDinamicos: {
            select: {
              materialId: true,
              formulaConsumo: true,
              material: {
                select: {
                  id: true,
                  nombre: true,
                  tipoRendimiento: true,
                  rendimientoTeorico: true,
                  unidadComercial: true,
                  unidadMedida: true,
                },
              },
            },
          },
        },
      });

      if (!template) {
        return res.status(404).json({ error: "Plantilla maestra no encontrada" });
      }

      let requiredVars: string[] = [];
      try {
        const raw =
          typeof template.variablesJSON === "string"
            ? JSON.parse(template.variablesJSON || "[]")
            : template.variablesJSON;
        if (Array.isArray(raw)) {
          requiredVars = raw
            .map((v: any) => (v?.id || "").toString().trim())
            .filter((id: string) => !!id);
        }
      } catch {
        requiredVars = [];
      }

      const missingVars = requiredVars.filter((varId) => {
        const value = resolveDynamicVariableValueForUpdate(parsedValoresDinamicos, varId);
        return value === undefined || value === null || value === "";
      });

      if (missingVars.length > 0) {
        return res.status(400).json({
          error: `Faltan variables requeridas para la plantilla ${template.nombre}: ${missingVars.join(", ")}`,
          missingVars,
        });
      }

      const measurementErrors = validateTemplateSupplyMeasurementCoherence({
        arquetipo: template.arquetipo,
        insumosDinamicos: Array.isArray(template.insumosDinamicos) ? template.insumosDinamicos : [],
        materialById: new Map<string, any>(),
      });

      if (measurementErrors.length > 0) {
        return res.status(400).json({
          error: `Incoherencia dimensional en plantilla ${template.nombre}`,
          details: measurementErrors,
        });
      }
    }

    const resolvedTaskName = await resolveTaskName(nombre, templateId, task.espacioId);

    const updatedTask = await (prisma as any).tarea.update({
      where: { id: req.params.id },
      data: {
        nombre: resolvedTaskName,
        duracionDias: Number(duracionDias),
        templateId,
        valoresDinamicos:
          typeof valoresDinamicos === "string"
            ? valoresDinamicos
            : JSON.stringify(parsedValoresDinamicos || {}),
      },
    });

    await syncTaskAssignments(updatedTask.id, recursosAsignados, personalAsignado, {
      espacioId: task.espacioId,
      templateId: templateId || null,
      valoresDinamicos: parsedValoresDinamicos,
    });

    const resolvedTemplateVersionId =
      templateVersionId ||
      (templateId ? await getLatestTemplateVersionId(String(templateId)) : null);

    if (resolvedTemplateVersionId) {
      try {
        await (prisma as any).$executeRawUnsafe(
          `UPDATE "Tarea"
           SET "templateVersionId" = $2,
               "parametrosOverride" = $3::jsonb,
               "variableVinculada" = COALESCE($4, "variableVinculada")
           WHERE "id" = $1`,
          updatedTask.id,
          resolvedTemplateVersionId,
          JSON.stringify(parametrosOverride || parsedValoresDinamicos || {}),
          variableVinculada || null
        );
      } catch {
      }
    }

    const updatedCosts = await calculateSpaceApuCost(task.espacioId);

    res.json({
      task: updatedTask,
      costos: {
        totalActividadCreada:
          updatedCosts.espacio.actividades.find((a) => a.tareaId === updatedTask.id)?.totalActividad || 0,
        totalUO: updatedCosts.totalUO,
        totalProyecto: updatedCosts.totalProyecto,
        proyectoId: updatedCosts.proyectoId,
      },
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const task = await (prisma as any).tarea.findUnique({
      where: { id },
      select: { id: true, espacioId: true },
    });

    if (!task) {
      return res.status(404).json({ error: "Actividad no encontrada" });
    }

    const isClosed = await isProjectClosedBySpaceId(task.espacioId);
    if (isClosed) {
      return res.status(409).json({
        error:
          "El presupuesto del proyecto está CERRADO. Debes crear una adenda/revisión antes de eliminar actividades.",
      });
    }

    await (prisma as any).$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(
        `DELETE FROM "AsignacionRecurso" WHERE "tareaId" = $1`,
        id
      );
      await tx.$executeRawUnsafe(
        `DELETE FROM "AsignacionPersonal" WHERE "tareaId" = $1`,
        id
      );
      await tx.$executeRawUnsafe(
        `DELETE FROM "DependenciaTarea" WHERE "predecesoraId" = $1 OR "sucesoraId" = $1`,
        id
      );
      await tx.$executeRawUnsafe(
        `DELETE FROM "ExpertDecisionTrace" WHERE "tareaId" = $1`,
        id
      );

      await tx.tarea.delete({ where: { id } });
    });

    res.json({ success: true, id });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// D6: aplicar paquete experto a actividad (source=EXPERTO + trace)
app.post("/api/tasks/:id/apply-expert", async (req, res) => {
  try {
    const result = await applyExpertPackageToTask(req.params.id, req.body || {});
    res.json(result);
  } catch (e: any) {
    const message = String(e?.message || "");
    if (message.toLowerCase().includes("no encontrada")) {
      return res.status(404).json({ error: message });
    }
    if (message.toLowerCase().includes("cerrado") || message.toLowerCase().includes("adenda")) {
      return res.status(409).json({ error: message });
    }
    res.status(400).json({ error: message || "No se pudo aplicar paquete experto" });
  }
});

// D6: inspeccion de recursos con source/trace
app.get("/api/tasks/:id/resources", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT ar."id", ar."tareaId", ar."materialId", ar."equipoId", ar."consumibleId", ar."cantidad", ar."costoUnitario", ar."source", ar."traceId",
              m."nombre" AS "materialNombre", e."nombre" AS "equipoNombre", c."nombre" AS "consumibleNombre"
       FROM "AsignacionRecurso" ar
       LEFT JOIN "Material" m ON m."id" = ar."materialId"
       LEFT JOIN "Equipo" e ON e."id" = ar."equipoId"
       LEFT JOIN "Consumible" c ON c."id" = ar."consumibleId"
       WHERE ar."tareaId" = $1
       ORDER BY ar."source" ASC, ar."id" ASC`,
      req.params.id
    );

    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/tasks/:id/expert-traces", async (req, res) => {
  try {
    const rows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "tareaId", "diagnosticoId", "escenario", "resumen", "payload", "creadoEn"
       FROM "ExpertDecisionTrace"
       WHERE "tareaId" = $1
       ORDER BY "creadoEn" DESC`,
      req.params.id
    );
    res.json(rows);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Salud de conexion DB (endpoint liviano para monitor de UI)
app.get("/api/health/db", async (_req, res) => {
  const startedAt = Date.now();
  try {
    const pingRows: any[] = await (prisma as any).$queryRawUnsafe(`SELECT 1 AS ok`);
    const latencyMs = Date.now() - startedAt;
    const ok = Number(pingRows?.[0]?.ok || 0) === 1;

    res.json({
      ok,
      latencyMs,
      checkedAt: new Date().toISOString(),
      service: "postgres",
    });
  } catch (e: any) {
    const latencyMs = Date.now() - startedAt;
    res.status(503).json({
      ok: false,
      latencyMs,
      checkedAt: new Date().toISOString(),
      service: "postgres",
      error: e?.message || "DB_UNAVAILABLE",
    });
  }
});

// D7: auditoria de migracion experta (DB + codigo)
app.get("/api/expert/migration-status", async (_req, res) => {
  try {
    const sourceColumnRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'AsignacionRecurso'
         AND column_name = 'source'`
    );

    const traceColumnRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'AsignacionRecurso'
         AND column_name = 'traceId'`
    );

    const traceTableRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT to_regclass('public."ExpertDecisionTrace"') IS NOT NULL AS exists`
    );

    const diagnosticoTableRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT to_regclass('public."Diagnostico"') IS NOT NULL AS exists`
    );

    const asignacionCounts: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE "source" = 'EXPERTO')::int AS experto,
         COUNT(*) FILTER (WHERE "source" = 'MANUAL')::int AS manual,
         COUNT(*) FILTER (WHERE "source" = 'TEMPLATE')::int AS template
       FROM "AsignacionRecurso"`
    );

    const traceCountRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count FROM "ExpertDecisionTrace"`
    );

    const duplicateKeyRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM (
         SELECT "tareaId", "materialId", "equipoId", "consumibleId", COUNT(*)
         FROM "AsignacionRecurso"
         GROUP BY "tareaId", "materialId", "equipoId", "consumibleId"
         HAVING COUNT(*) > 1
       ) d`
    );

    const expertWithoutTraceRows: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT COUNT(*)::int AS count
       FROM "AsignacionRecurso"
       WHERE "source" = 'EXPERTO'
         AND ("traceId" IS NULL OR LENGTH(TRIM("traceId")) = 0)`
    );

    const diagnosticoCountRows: any[] = diagnosticoTableRows?.[0]?.exists
      ? await (prisma as any).$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM "Diagnostico"`)
      : [{ count: 0 }];

    const dbStatus = {
      sourceColumn: Number(sourceColumnRows?.[0]?.count || 0) > 0,
      traceIdColumn: Number(traceColumnRows?.[0]?.count || 0) > 0,
      expertDecisionTraceTable: Boolean(traceTableRows?.[0]?.exists),
      diagnosticoTable: Boolean(diagnosticoTableRows?.[0]?.exists),
    };

    const counters = {
      asignaciones: {
        total: Number(asignacionCounts?.[0]?.total || 0),
        experto: Number(asignacionCounts?.[0]?.experto || 0),
        manual: Number(asignacionCounts?.[0]?.manual || 0),
        template: Number(asignacionCounts?.[0]?.template || 0),
      },
      traces: Number(traceCountRows?.[0]?.count || 0),
      diagnosticos: Number(diagnosticoCountRows?.[0]?.count || 0),
    };

    const backendStatus = {
      recommendationEndpoint: true,
      validationEndpoint: true,
      variablesEndpoint: true,
      commercialEndpoint: true,
      applyExpertEndpoint: true,
      resourcesInspectEndpoint: true,
      tracesInspectEndpoint: true,
      migrationAuditEndpoint: true,
      systemLayersEndpoint: true,
      systemBreakdownEndpoint: true,
      technicalMemoryEndpoint: true,
    };

    const logicalStatus = {
      antiDuplicateKeys: Number(duplicateKeyRows?.[0]?.count || 0) === 0,
      duplicateResourceKeys: Number(duplicateKeyRows?.[0]?.count || 0),
      expertAssignmentsWithTrace:
        Number(asignacionCounts?.[0]?.experto || 0) - Number(expertWithoutTraceRows?.[0]?.count || 0),
      expertAssignmentsWithoutTrace: Number(expertWithoutTraceRows?.[0]?.count || 0),
      overlayExpertMode: true,
    };

    res.json({
      generatedAt: new Date().toISOString(),
      dbStatus,
      backendStatus,
      counters,
      logicalStatus,
      prismaSchemaDriftHints: {
        asignacionRecursoSourceInPrismaSchema: false,
        asignacionRecursoTraceIdInPrismaSchema: false,
        expertDecisionTraceModelInPrismaSchema: false,
      },
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message || "No se pudo auditar migracion" });
  }
});

// Create Dependency between Tasks
app.post("/api/tasks/dependencies", async (req, res) => {
  try {
    const { predecesoraId, sucesoraId, tipo, lag } = req.body;
    const dep = await (prisma as any).dependenciaTarea.create({
      data: { predecesoraId, sucesoraId, tipo, lag: Number(lag || 0) },
    });
    res.json(dep);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

(async () => {
  try {
    await ensureTemplateToolTable();
    await ensureTemplatePersonalTable();
    await ensurePersonalCarnetInfrastructure();
    await ensureTemplateSupplyColumns();
    await ensureEspacioSubGeometriasColumn();
    await ensureExpertMvpCore();
    await ensureMaterialTechSprint1();
    await ensureMaterialTaxonomyNormalization();
    await ensureMaterialBrandCatalog();
    await ensureStandaloneBudgetModule();

    // Si existe un build de frontend en `dist`, servirlo como SPA (fallback a index.html)
    const distPath = path.join(process.cwd(), 'dist');
    try {
      await fs.access(distPath);
      app.use(express.static(distPath));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(distPath, 'index.html'));
      });
      console.log(`📦 Serviendo frontend estático desde ${distPath}`);
    } catch (e) {
      console.log('ℹ️ No se encontró `dist` — no se sirve frontend estático.');
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 API DalcaMetrix activa en http://0.0.0.0:${PORT}`);
      console.log(`📄 Ejemplo CURL Memoria Tecnica (JSON): curl "http://0.0.0.0:${PORT}/api/projects/<PROJECT_ID>/technical-memory"`);
      console.log(`📝 Ejemplo CURL Memoria Tecnica (Markdown): curl "http://0.0.0.0:${PORT}/api/projects/<PROJECT_ID>/technical-memory?format=markdown"`);
    });
  } catch (error: any) {
    console.error("❌ No se pudo iniciar API (bootstrap inicial):", error?.message || error);
    process.exit(1);
  }
})();

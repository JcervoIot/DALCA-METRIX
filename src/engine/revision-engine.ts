import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { calculateProjectApuCost } from "./apu-cost-engine.js";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

function toNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

async function getDraftOrCreateRevision(
  proyectoId: string,
  motivo?: string,
  moneda = "USD"
) {
  const existingDraft: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", "numeroRevision" FROM "ProyectoRevision" WHERE "proyectoId" = $1 AND "estado" = 'BORRADOR' ORDER BY "numeroRevision" DESC LIMIT 1`,
    proyectoId
  );

  if (existingDraft[0]) {
    return {
      revisionId: String(existingDraft[0].id),
      numeroRevision: Number(existingDraft[0].numeroRevision),
      created: false,
    };
  }

  const maxRow: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT COALESCE(MAX("numeroRevision"), 0) AS max_rev FROM "ProyectoRevision" WHERE "proyectoId" = $1`,
    proyectoId
  );
  const nextRevision = toNum(maxRow[0]?.max_rev, 0) + 1;

  const inserted: any[] = await (prisma as any).$queryRawUnsafe(
    `INSERT INTO "ProyectoRevision" ("proyectoId", "numeroRevision", "estado", "motivo", "moneda") VALUES ($1, $2, 'BORRADOR', $3, $4) RETURNING "id", "numeroRevision"`,
    proyectoId,
    nextRevision,
    motivo || null,
    moneda
  );

  return {
    revisionId: String(inserted[0].id),
    numeroRevision: Number(inserted[0].numeroRevision),
    created: true,
  };
}

export async function createAddendumRevision(
  proyectoId: string,
  payload?: { motivo?: string; creadoPor?: string }
) {
  const projectRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", COALESCE("moneda", 'USD') AS moneda FROM "Proyecto" WHERE "id" = $1`,
    proyectoId
  );

  if (!projectRows[0]) {
    throw new Error("Proyecto no encontrado");
  }

  const result = await getDraftOrCreateRevision(
    proyectoId,
    payload?.motivo,
    String(projectRows[0].moneda || "USD")
  );

  await (prisma as any).$executeRawUnsafe(
    `UPDATE "Proyecto" SET "estadoPresupuesto" = 'BORRADOR', "revisionActual" = $2 WHERE "id" = $1`,
    proyectoId,
    result.numeroRevision
  );

  return {
    proyectoId,
    ...result,
    estadoProyecto: "BORRADOR",
  };
}

export async function listProjectRevisions(proyectoId: string) {
  const revisions: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", "numeroRevision", "estado", "motivo", "creadoEn", "cerradoEn", "cerradoPor", "moneda"
     FROM "ProyectoRevision"
     WHERE "proyectoId" = $1
     ORDER BY "numeroRevision" DESC`,
    proyectoId
  );
  return revisions;
}

export async function closeProjectRevision(
  proyectoId: string,
  payload?: { motivo?: string; cerradoPor?: string }
) {
  const projectRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", "nombre", COALESCE("moneda", 'USD') AS moneda, COALESCE("margenUtilidad", 0) AS margen
     FROM "Proyecto"
     WHERE "id" = $1`,
    proyectoId
  );

  if (!projectRows[0]) {
    throw new Error("Proyecto no encontrado");
  }

  const project = projectRows[0];
  const draft = await getDraftOrCreateRevision(proyectoId, payload?.motivo, String(project.moneda));
  const revisionId = draft.revisionId;

  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "RevisionInsumoSnapshot"
      WHERE "revisionActividadId" IN (
        SELECT ras."id"
        FROM "RevisionActividadSnapshot" ras
        JOIN "RevisionUOSnapshot" rus ON rus."id" = ras."revisionUOId"
        WHERE rus."revisionId" = $1
      )`,
    revisionId
  );
  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "RevisionActividadSnapshot"
      WHERE "revisionUOId" IN (
        SELECT "id" FROM "RevisionUOSnapshot" WHERE "revisionId" = $1
      )`,
    revisionId
  );
  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "RevisionUOSnapshot" WHERE "revisionId" = $1`,
    revisionId
  );
  await (prisma as any).$executeRawUnsafe(
    `DELETE FROM "RevisionTotalSnapshot" WHERE "revisionId" = $1`,
    revisionId
  );

  const apu = await calculateProjectApuCost(proyectoId);

  for (const uo of apu.unidadesObra) {
    const uoInserted: any[] = await (prisma as any).$queryRawUnsafe(
      `INSERT INTO "RevisionUOSnapshot"
        ("revisionId", "espacioId", "nombreUO", "largo", "ancho", "alto", "perimetro", "areaPiso", "areaParedes", "volumen", "totalUO")
       VALUES
        ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING "id"`,
      revisionId,
      uo.espacioId,
      uo.nombre,
      uo.dimensiones.largo,
      uo.dimensiones.ancho,
      uo.dimensiones.alto,
      uo.dimensiones.perimetro,
      uo.dimensiones.areaPiso,
      uo.dimensiones.areaParedes,
      uo.dimensiones.volumen,
      uo.totalUO
    );

    const revisionUoId = String(uoInserted[0].id);

    for (const activity of uo.actividades) {
      const taskMeta: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "templateVersionId", "templateId", "parametrosOverride", "valoresDinamicos"
         FROM "Tarea"
         WHERE "id" = $1
         LIMIT 1`,
        activity.tareaId
      );

      const activityInserted: any[] = await (prisma as any).$queryRawUnsafe(
        `INSERT INTO "RevisionActividadSnapshot"
          ("revisionUOId", "tareaId", "templateVersionId", "nombreActividad", "variableVinculada", "formulaBase", "parametrosAplicados", "resultadoBase", "totalActividad")
         VALUES
          ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
         RETURNING "id"`,
        revisionUoId,
        activity.tareaId,
        taskMeta[0]?.templateVersionId || null,
        activity.nombre,
        activity.variableVinculada,
        null,
        JSON.stringify(taskMeta[0]?.parametrosOverride || taskMeta[0]?.valoresDinamicos || {}),
        activity.cantidadBase,
        activity.totalActividad
      );

      const revisionActividadId = String(activityInserted[0].id);

      for (const resource of activity.recursos) {
        await (prisma as any).$executeRawUnsafe(
          `INSERT INTO "RevisionInsumoSnapshot"
            ("revisionActividadId", "tipoRecurso", "recursoId", "nombreRecurso", "formulaConsumo", "cantidadTeorica", "desperdicioPct", "cantidadReal", "precioUnitario", "subtotal", "moneda")
           VALUES
            ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          revisionActividadId,
          resource.tipo,
          null,
          resource.nombre,
          resource.formula || null,
          resource.cantidadTeorica,
          resource.desperdicioPct,
          resource.cantidadReal,
          resource.precioUnitario,
          resource.subtotal,
          String(project.moneda || "USD")
        );
      }
    }
  }

  const totalConMargen = apu.totalProyecto * (1 + toNum(project.margen, 0));

  await (prisma as any).$executeRawUnsafe(
    `INSERT INTO "RevisionTotalSnapshot"
      ("revisionId", "totalMateriales", "totalManoObra", "totalEquipos", "totalConsumibles", "totalProyecto", "margenUtilidadPct", "totalConMargen")
     VALUES
      ($1, $2, $3, $4, $5, $6, $7, $8)`,
    revisionId,
    apu.totalesPorTipo.materiales,
    apu.totalesPorTipo.manoObra,
    apu.totalesPorTipo.equipos,
    apu.totalesPorTipo.consumibles,
    apu.totalProyecto,
    toNum(project.margen, 0),
    totalConMargen
  );

  await (prisma as any).$executeRawUnsafe(
    `UPDATE "ProyectoRevision"
     SET "estado" = 'CERRADA', "cerradoEn" = now(), "cerradoPor" = $2
     WHERE "id" = $1`,
    revisionId,
    payload?.cerradoPor || null
  );

  await (prisma as any).$executeRawUnsafe(
    `UPDATE "Proyecto"
     SET "estadoPresupuesto" = 'CERRADO', "revisionActual" = $2
     WHERE "id" = $1`,
    proyectoId,
    draft.numeroRevision
  );

  return {
    proyectoId,
    revisionId,
    numeroRevision: draft.numeroRevision,
    nombreProyecto: String(project.nombre),
    moneda: String(project.moneda || "USD"),
    totalProyecto: apu.totalProyecto,
    totalConMargen,
    unidadesObra: apu.unidadesObra.length,
    estadoRevision: "CERRADA",
  };
}

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

type NumDict = Record<string, number>;

export interface RecursoDetalle {
  tipo: "MATERIAL" | "CONSUMIBLE" | "EQUIPO" | "MANO_OBRA";
  source?: "TEMPLATE" | "MANUAL" | "EXPERTO";
  nombre: string;
  cantidadTeorica: number;
  desperdicioPct: number;
  cantidadReal: number;
  precioUnitario: number;
  subtotal: number;
  formula?: string;
}

export interface ActividadCosteo {
  tareaId: string;
  nombre: string;
  variableVinculada: string;
  cantidadBase: number;
  totalActividad: number;
  recursos: RecursoDetalle[];
}

export interface UnidadObraCosteo {
  espacioId: string;
  nombre: string;
  dimensiones: {
    largo: number;
    ancho: number;
    alto: number;
    perimetro: number;
    areaPiso: number;
    areaParedes: number;
    volumen: number;
  };
  totalUO: number;
  actividades: ActividadCosteo[];
}

export interface ProjectApuCostResult {
  proyectoId: string;
  nombreProyecto: string;
  totalProyecto: number;
  totalesPorTipo: {
    materiales: number;
    consumibles: number;
    equipos: number;
    manoObra: number;
  };
  unidadesObra: UnidadObraCosteo[];
}

export interface SpaceApuCostResult {
  proyectoId: string;
  nombreProyecto: string;
  espacio: UnidadObraCosteo;
  totalUO: number;
  totalProyecto: number;
  totalesPorTipo: {
    materiales: number;
    consumibles: number;
    equipos: number;
    manoObra: number;
  };
}

function toNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "string" || value.trim().length === 0) return {};
  try {
    const parsed = JSON.parse(value);
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    return {};
  } catch {
    return {};
  }
}

function evaluateFormula(formula: string, scope: NumDict): number {
  try {
    const keys = Object.keys(scope);
    const values = Object.values(scope);
    const fn = new Function(...keys, `"use strict"; return (${formula});`);
    const result = fn(...values);
    return typeof result === "number" && Number.isFinite(result) ? result : 0;
  } catch {
    return 0;
  }
}

function resolveGeometryVars(espacio: any, valoresDinamicos: Record<string, unknown>): NumDict {
  const largo = toNum(espacio?.largo);
  const ancho = toNum(espacio?.ancho);
  const alto = toNum((espacio as any)?.alto ?? valoresDinamicos.Alto ?? valoresDinamicos.alto);

  const areaPiso = largo > 0 && ancho > 0 ? largo * ancho : toNum(espacio?.area);
  const perimetro =
    largo > 0 && ancho > 0 ? 2 * (largo + ancho) : toNum(espacio?.perimetro);
  const areaParedes = perimetro * alto;
  const volumen = largo * ancho * alto;

  return {
    L: largo,
    A: ancho,
    H: alto,
    Largo: largo,
    Ancho: ancho,
    Alto: alto,
    Area_Piso: areaPiso,
    Area_Paredes: areaParedes,
    Area: areaPiso,
    Perimetro: perimetro,
    Volumen: volumen,
  };
}

function normalizeMaterialKey(value: unknown): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function normalizeMaterialIdToken(value: unknown): string {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function toPascalCase(value: string): string {
  if (!value) return "";
  return value
    .split("_")
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join("");
}

function registerMaterialInScope(
  scope: NumDict,
  material: { id?: string; nombre?: string } | undefined,
  cantidadTeorica: number,
  cantidadReal: number
) {
  const materialNameKey = normalizeMaterialKey(material?.nombre);
  const materialIdToken = normalizeMaterialIdToken(material?.id);
  const pascalName = toPascalCase(materialNameKey);

  if (materialIdToken) {
    scope[`MAT_${materialIdToken}_QTY`] = cantidadReal;
    scope[`MAT_${materialIdToken}_THEO`] = cantidadTeorica;
  }

  if (materialNameKey) {
    scope[`${materialNameKey}_qty`] = cantidadReal;
    scope[`${materialNameKey}_theo`] = cantidadTeorica;
  }

  if (pascalName) {
    scope[`${pascalName}Qty`] = cantidadReal;
    scope[`${pascalName}Theo`] = cantidadTeorica;
  }

  // Backward compatibility with existing dosage formulas.
  if (materialNameKey.includes("cemento")) {
    scope.CementoKg = cantidadReal;
    scope.cementoKg = cantidadReal;
    scope.cemento_kg = cantidadReal;
    scope.cemento = cantidadReal;
    scope.CementoKgTeorico = cantidadTeorica;
  }
}

function resolveVariableVinculada(task: any): string {
  const linkedRaw =
    (task as any)?.variableVinculada ??
    (task as any)?.unidadBase ??
    (task?.template as any)?.variableVinculada ??
    (task?.template as any)?.unidadBase ??
    task?.template?.arquetipo ??
    "AREA_PISO";

  const normalized = String(linkedRaw).toUpperCase();
  if (normalized === "AREA") return "AREA_PISO";
  return normalized;
}

function valueFromLinkedVariable(linked: string, scope: NumDict): number {
  switch (linked) {
    case "AREA_PISO":
    case "AREA_TECHO":
      return scope.Area_Piso ?? scope.Area ?? 0;
    case "AREA_PAREDES":
      return scope.Area_Paredes ?? 0;
    case "PERIMETRO":
      return scope.Perimetro ?? 0;
    case "VOLUMEN":
      return scope.Volumen ?? 0;
    case "L":
    case "LARGO":
      return scope.Largo ?? scope.L ?? 0;
    case "A":
    case "ANCHO":
      return scope.Ancho ?? scope.A ?? 0;
    case "H":
    case "ALTO":
      return scope.Alto ?? scope.H ?? 0;
    default:
      return scope.Area_Piso ?? scope.Area ?? 0;
  }
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export async function calculateProjectApuCost(proyectoId: string): Promise<ProjectApuCostResult> {
  const proyecto = await (prisma as any).proyecto.findUnique({
    where: { id: proyectoId },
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
                },
              },
              recursos: {
                include: {
                  material: true,
                  consumible: true,
                  equipo: true,
                },
              },
              cuadrillas: true,
              personal: {
                include: { personal: true },
              },
            },
          },
        },
      },
    },
  });

  if (!proyecto) {
    throw new Error("Proyecto no encontrado");
  }

  const spaceHeightsRows: any[] = await (prisma as any).$queryRawUnsafe(
    `SELECT "id", COALESCE("alto", 0) AS alto FROM "Espacio" WHERE "proyectoId" = $1`,
    proyectoId
  );
  const spaceHeightMap = new Map<string, number>();
  for (const row of spaceHeightsRows) {
    spaceHeightMap.set(String(row.id), toNum(row.alto, 0));
  }

  const latestSupplies = await (prisma as any).suministro.findMany({
    orderBy: [{ materialId: "asc" }, { fechaUpdate: "desc" }],
    select: { materialId: true, precioCompraUSD: true },
  });

  const materialPriceMap: Record<string, number> = {};
  for (const s of latestSupplies as any[]) {
    if (!materialPriceMap[s.materialId]) {
      materialPriceMap[s.materialId] = toNum(s.precioCompraUSD);
    }
  }

  const taskIds = proyecto.espacios.flatMap((esp: any) =>
    (esp?.tareas || []).map((t: any) => String(t.id))
  );

  const sourceByAsignacionId: Record<string, "TEMPLATE" | "MANUAL" | "EXPERTO"> = {};
  if (taskIds.length > 0) {
    try {
      const rows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "id", COALESCE("source", 'MANUAL') AS "source"
         FROM "AsignacionRecurso"
         WHERE "tareaId" = ANY($1::text[])`,
        taskIds
      );
      for (const row of rows) {
        const key = String(row.id);
        const source = String(row.source || "MANUAL").toUpperCase();
        sourceByAsignacionId[key] =
          source === "EXPERTO" || source === "TEMPLATE" ? (source as any) : "MANUAL";
      }
    } catch {
      // Backward compatibility if source column is not available in older DBs.
    }
  }

  let totalMateriales = 0;
  let totalConsumibles = 0;
  let totalEquipos = 0;
  let totalManoObra = 0;

  const unidadesObra: UnidadObraCosteo[] = [];

  for (const espacio of proyecto.espacios as any[]) {
    const actividades: ActividadCosteo[] = [];
    let totalUO = 0;

    for (const tarea of espacio.tareas as any[]) {
      const varsLocales = parseJsonObject(tarea.valoresDinamicos);
      if (spaceHeightMap.has(String(espacio.id))) {
        varsLocales.Alto = spaceHeightMap.get(String(espacio.id)) || 0;
      }
      const scopeBase = resolveGeometryVars(espacio, varsLocales);

      for (const [key, value] of Object.entries(varsLocales)) {
        const num = toNum(value, Number.NaN);
        if (Number.isFinite(num)) {
          scopeBase[key] = num;
        }
      }

      const variableVinculada = resolveVariableVinculada(tarea);
      let cantidadBase = valueFromLinkedVariable(variableVinculada, scopeBase);

      if (tarea.template?.formulaVolumenBase) {
        cantidadBase = evaluateFormula(tarea.template.formulaVolumenBase, scopeBase);
      }

      const formulaScope: NumDict = {
        ...scopeBase,
        ResultadoBase: cantidadBase,
      };

      const recursos: RecursoDetalle[] = [];
      let totalActividad = 0;

      const orderedSupplies = [...((tarea.template?.insumosDinamicos || []) as any[])].sort((a: any, b: any) => {
        const orderA = toNum(a?.ordenCalculo, 0);
        const orderB = toNum(b?.ordenCalculo, 0);
        if (orderA !== orderB) return orderA - orderB;
        return String(a?.materialId || "").localeCompare(String(b?.materialId || ""));
      });

      for (const insumo of orderedSupplies) {
        if (insumo?.material?.marcadoParaBorrar === true || insumo?.material?.activo === false) {
          continue;
        }

        const cantidadTeorica = evaluateFormula(insumo.formulaConsumo || "ResultadoBase", formulaScope);
        const desperdicioPct = toNum(
          (insumo as any).desperdicioPct ?? insumo.material?.desperdicioSugerido,
          0
        );
        const cantidadReal = cantidadTeorica * (1 + desperdicioPct);

        registerMaterialInScope(
          formulaScope,
          {
            id: String(insumo.materialId || insumo.material?.id || ""),
            nombre: String(insumo.material?.nombre || ""),
          },
          cantidadTeorica,
          cantidadReal
        );

        const precioUnitario = toNum(
          (insumo as any).precioUnitarioSnapshot ??
            materialPriceMap[insumo.materialId] ??
            0
        );

        const subtotal = cantidadReal * precioUnitario;
        totalActividad += subtotal;
        totalMateriales += subtotal;

        recursos.push({
          tipo: "MATERIAL",
          nombre: insumo.material?.nombre || "Material",
          cantidadTeorica,
          desperdicioPct,
          cantidadReal,
          precioUnitario,
          subtotal,
          formula: insumo.formulaConsumo,
        });
      }

      for (const asignacion of (tarea.recursos || []) as any[]) {
        const cantidadTeorica = toNum(asignacion.cantidadTeorica ?? asignacion.cantidad);
        const desperdicioPct = toNum((asignacion as any).desperdicioPct, 0);
        const cantidadReal = cantidadTeorica * (1 + desperdicioPct);
        const precioUnitario = toNum(asignacion.costoUnitario);
        const subtotal = cantidadReal * precioUnitario;

        if (asignacion.materialId) totalMateriales += subtotal;
        else if (asignacion.consumibleId) totalConsumibles += subtotal;
        else if (asignacion.equipoId) totalEquipos += subtotal;

        totalActividad += subtotal;

        recursos.push({
          tipo: asignacion.materialId
            ? "MATERIAL"
            : asignacion.consumibleId
              ? "CONSUMIBLE"
              : "EQUIPO",
          source: sourceByAsignacionId[String(asignacion.id)] || "MANUAL",
          nombre:
            asignacion.material?.nombre ||
            asignacion.consumible?.nombre ||
            asignacion.equipo?.nombre ||
            "Recurso",
          cantidadTeorica,
          desperdicioPct,
          cantidadReal,
          precioUnitario,
          subtotal,
        });
      }

      const duracionDias = toNum(tarea.duracionDias, 1);

      for (const cuadrilla of (tarea.cuadrillas || []) as any[]) {
        const cantidadTeorica = duracionDias;
        const costoDia = toNum(cuadrilla.costoDia);
        const subtotal = cantidadTeorica * costoDia;
        totalActividad += subtotal;
        totalManoObra += subtotal;

        recursos.push({
          tipo: "MANO_OBRA",
          nombre: cuadrilla.nombre || "Cuadrilla",
          cantidadTeorica,
          desperdicioPct: 0,
          cantidadReal: cantidadTeorica,
          precioUnitario: costoDia,
          subtotal,
        });
      }

      for (const asignacionPersonal of (tarea.personal || []) as any[]) {
        const cantidadTeorica = duracionDias;
        const costoDia = toNum(asignacionPersonal.costoDia ?? asignacionPersonal.personal?.costoDia);
        const subtotal = cantidadTeorica * costoDia;
        totalActividad += subtotal;
        totalManoObra += subtotal;

        recursos.push({
          tipo: "MANO_OBRA",
          nombre: asignacionPersonal.personal?.nombre || "Personal",
          cantidadTeorica,
          desperdicioPct: 0,
          cantidadReal: cantidadTeorica,
          precioUnitario: costoDia,
          subtotal,
        });
      }

      totalUO += totalActividad;

      actividades.push({
        tareaId: tarea.id,
        nombre: tarea.nombre || tarea.template?.nombre || "Actividad",
        variableVinculada,
        cantidadBase,
        totalActividad: roundCurrency(totalActividad),
        recursos: recursos.map((r) => ({
          ...r,
          cantidadTeorica: roundCurrency(r.cantidadTeorica),
          cantidadReal: roundCurrency(r.cantidadReal),
          precioUnitario: roundCurrency(r.precioUnitario),
          subtotal: roundCurrency(r.subtotal),
        })),
      });
    }

    const vars = resolveGeometryVars(espacio, {
      Alto: spaceHeightMap.get(String(espacio.id)) || 0,
    });
    unidadesObra.push({
      espacioId: espacio.id,
      nombre: espacio.nombre,
      dimensiones: {
        largo: roundCurrency(vars.Largo),
        ancho: roundCurrency(vars.Ancho),
        alto: roundCurrency(vars.Alto),
        perimetro: roundCurrency(vars.Perimetro),
        areaPiso: roundCurrency(vars.Area_Piso),
        areaParedes: roundCurrency(vars.Area_Paredes),
        volumen: roundCurrency(vars.Volumen),
      },
      totalUO: roundCurrency(totalUO),
      actividades,
    });
  }

  const totalProyecto = totalMateriales + totalConsumibles + totalEquipos + totalManoObra;

  return {
    proyectoId: proyecto.id,
    nombreProyecto: proyecto.nombre,
    totalProyecto: roundCurrency(totalProyecto),
    totalesPorTipo: {
      materiales: roundCurrency(totalMateriales),
      consumibles: roundCurrency(totalConsumibles),
      equipos: roundCurrency(totalEquipos),
      manoObra: roundCurrency(totalManoObra),
    },
    unidadesObra,
  };
}

export async function calculateSpaceApuCost(espacioId: string): Promise<SpaceApuCostResult> {
  const projectRows = await (prisma as any).espacio.findUnique({
    where: { id: espacioId },
    select: { proyectoId: true },
  });

  if (!projectRows?.proyectoId) {
    throw new Error("Unidad de obra no encontrada");
  }

  const projectCost = await calculateProjectApuCost(projectRows.proyectoId);
  const space = projectCost.unidadesObra.find((u) => u.espacioId === espacioId);

  if (!space) {
    throw new Error("Unidad de obra no encontrada en el cálculo del proyecto");
  }

  return {
    proyectoId: projectCost.proyectoId,
    nombreProyecto: projectCost.nombreProyecto,
    espacio: space,
    totalUO: space.totalUO,
    totalProyecto: projectCost.totalProyecto,
    totalesPorTipo: projectCost.totalesPorTipo,
  };
}

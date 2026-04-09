import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

/**
 * Motor de evaluación de fórmulas matemáticas sin dependencias externas.
 */
function evaluateFormula(formula: string, scope: Record<string, number>): number {
    try {
        const keys = Object.keys(scope);
        const values = Object.values(scope);
        const fn = new Function(...keys, `"use strict"; return (${formula});`);
        const result = fn(...values);
        if (typeof result !== 'number' || !isFinite(result)) return 0;
        return result;
    } catch (e) {
        console.error(`[BOM Engine] Error evaluando fórmula "${formula}":`, e);
        return 0;
    }
}

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

export interface BudgetBreakdown {
    proyectoId: string;
    nombre: string;
    costoMateriales: number;
    costoConsumibles: number;
    costoManoObra: number;
    costoEquipos: number;
    costoTotal: number;
    detallesPorEspacio: any[];
    insumosGlobales: Record<string, { cantidad: number, unidad: string, costo: number }>;
}

export async function calculateProjectBudget(proyectoId: string): Promise<BudgetBreakdown> {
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
                                        include: { material: true }
                                    },
                                    consumibles: true,
                                    equipos: true
                                }
                            },
                            recursos: {
                                include: {
                                    material: true
                                }
                            },
                            cuadrillas: true
                        }
                    }
                }
            }
        }
    });

    if (!proyecto) throw new Error("Proyecto no encontrado");

    let totalMat = 0;
    let totalCons = 0;
    let totalLabor = 0;
    let totalEquip = 0;
    const detalles: any[] = [];
    const insumosGlobales: Record<string, { cantidad: number, unidad: string, costo: number }> = {};

    for (const espacio of proyecto.espacios) {
        let espacioCosto = 0;

        for (const tarea of espacio.tareas) {
            // Evaluacion Base Parametrica (Math.js)
            let ResultadoBase = espacio.area || 0; // Fallback
            if (tarea.template && tarea.template.formulaVolumenBase) {
                try {
                    const scope = {
                        Area: espacio.area || 0,
                        Perimetro: espacio.perimetro || 0,
                        ...JSON.parse(tarea.valoresDinamicos || '{}')
                    };
                    ResultadoBase = evaluateFormula(tarea.template.formulaVolumenBase, scope);
                } catch (e) {
                    console.error(`Error evaluando formula base para tarea ${tarea.id}:`, e);
                    ResultadoBase = 0;
                }
            }

            // 1. Materiales Asignados Directamente
            for (const asignacion of tarea.recursos) {
                const costoItem = asignacion.cantidad * (asignacion.costoUnitario || (asignacion.material && asignacion.material.precioCosto) || 0);
                totalMat += costoItem;
                espacioCosto += costoItem;

                if (asignacion.material) {
                    const key = asignacion.material.nombre;
                    if (!insumosGlobales[key]) insumosGlobales[key] = { cantidad: 0, unidad: asignacion.material.unidadComercial, costo: 0 };
                    insumosGlobales[key].cantidad += asignacion.cantidad;
                    insumosGlobales[key].costo += costoItem;
                }
            }

            // 1.5 Insumos Dinamicos (Motor Parametrico v2)
            if (tarea.template && tarea.template.insumosDinamicos) {
                // Scope completo: ResultadoBase + todas las variables dinámicas de la tarea
                const tareaVars = JSON.parse(tarea.valoresDinamicos || '{}');
                const insumoScope = {
                    ResultadoBase,
                    Area: espacio.area || 0,
                    Perimetro: espacio.perimetro || 0,
                    ...tareaVars
                };

                for (const insumo of tarea.template.insumosDinamicos) {
                    try {
                        const cantidadEstimada = evaluateFormula(insumo.formulaConsumo, insumoScope);
                        const costoItem = cantidadEstimada * (insumo.material.precioCosto || 0);

                        totalMat += costoItem;
                        espacioCosto += costoItem;

                        const key = insumo.material.nombre;
                        if (!insumosGlobales[key]) insumosGlobales[key] = { cantidad: 0, unidad: insumo.material.unidadComercial, costo: 0 };
                        insumosGlobales[key].cantidad += cantidadEstimada;
                        insumosGlobales[key].costo += costoItem;
                    } catch (e) {
                        console.error(`Error evaluando formula consumo para insumo ${insumo.id}:`, e);
                    }
                }
            }

            // 2. Consumibles (Basado en rendimiento)
            if (tarea.template && tarea.template.consumibles) {
                for (const cons of tarea.template.consumibles) {
                    const cantidadEstimada = espacio.area / (cons.rendimientoBase || 1);
                    const costoItem = cantidadEstimada * cons.costoUnitario;
                    totalCons += costoItem;
                    espacioCosto += costoItem;

                    const key = cons.nombre;
                    if (!insumosGlobales[key]) insumosGlobales[key] = { cantidad: 0, unidad: cons.unidad || 'UND', costo: 0 };
                    insumosGlobales[key].cantidad += cantidadEstimada;
                    insumosGlobales[key].costo += costoItem;
                }
            }

            // 3. Equipos
            if (tarea.template && tarea.template.equipos) {
                for (const eq of tarea.template.equipos) {
                    const costoItem = tarea.duracionDias * eq.costoDia;
                    totalEquip += costoItem;
                    espacioCosto += costoItem;
                }
            }

            // 4. Mano de Obra
            for (const cuadrilla of tarea.cuadrillas) {
                const costoItem = tarea.duracionDias * cuadrilla.costoDia;
                totalLabor += costoItem;
                espacioCosto += costoItem;
            }
        }

        detalles.push({
            id: espacio.id,
            espacio: espacio.nombre,
            area: espacio.area,
            costoEstimado: espacioCosto
        });
    }

    const costoSistema = totalMat + totalCons + totalLabor + totalEquip;

    return {
        proyectoId: proyecto.id,
        nombre: proyecto.nombre,
        costoMateriales: totalMat,
        costoConsumibles: totalCons,
        costoManoObra: totalLabor,
        costoEquipos: totalEquip,
        costoTotal: costoSistema,
        detallesPorEspacio: detalles,
        insumosGlobales
    };
}

if (process.argv[1]?.includes('bom-calc')) {
    (async () => {
        const proyectos = await (prisma as any).proyecto.findMany();
        if (proyectos[0]) {
            const budget = await calculateProjectBudget(proyectos[0].id);
            console.log(`📊 INFORME TÉCNICO: ${budget.nombre}`);
            console.table(budget.insumosGlobales);
            console.log(`TOTAL PROYECTADO: $${budget.costoTotal.toFixed(2)}`);
        }
        await (prisma as any).$disconnect();
    })();
}

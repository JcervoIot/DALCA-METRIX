import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

interface CPMTask {
    id: string;
    nombre: string;
    duracion: number;
    es: number; // Early Start
    ef: number; // Early Finish
    ls: number; // Late Start
    lf: number; // Late Finish
    slack: number; // Holgura (Total Float)
    isCritical: boolean;
    predecessors: string[];
    successors: string[];
}

export async function calculateCriticalPath(espacioId: string) {
    console.log(`🧮 Calculando Ruta Crítica para Espacio: ${espacioId}...`);

    // 1. Obtener todas las tareas y sus dependencias del espacio
    const tareasDB = await (prisma as any).tarea.findMany({
        where: { espacioId },
        include: {
            predecesoras: true,
            sucesoras: true
        }
    });

    if (tareasDB.length === 0) {
        console.log("No se encontraron tareas para este espacio.");
        return [];
    }

    // 2. Mapear a estructura CPM
    const tasks: Record<string, CPMTask> = {};
    tareasDB.forEach((t: any) => {
        tasks[t.id] = {
            id: t.id,
            nombre: t.nombre,
            duracion: t.duracionDias,
            es: 0,
            ef: 0,
            ls: 0,
            lf: 0,
            slack: 0,
            isCritical: false,
            predecessors: t.predecesoras.map((d: any) => d.predecesoraId),
            successors: t.sucesoras.map((d: any) => d.sucesoraId)
        };
    });

    // 3. Forward Pass (Ida): Cálculo de tiempos tempranos
    const processedForward = new Set<string>();
    let changed = true;
    while (changed && processedForward.size < Object.keys(tasks).length) {
        changed = false;
        for (const taskId in tasks) {
            if (processedForward.has(taskId)) continue;

            const t = tasks[taskId]!;
            const allPredecessorsProcessed = t.predecessors.every(pId => processedForward.has(pId));

            if (allPredecessorsProcessed) {
                if (t.predecessors.length === 0) {
                    t.es = 0;
                } else {
                    t.es = Math.max(...t.predecessors.map(pId => tasks[pId]!.ef));
                }
                t.ef = t.es + t.duracion;
                processedForward.add(taskId);
                changed = true;
            }
        }
    }

    // 4. Backward Pass (Vuelta): Cálculo de tiempos tardíos
    const maxEF = Math.max(...Object.values(tasks).map(t => t.ef));
    const processedBackward = new Set<string>();
    changed = true;
    while (changed && processedBackward.size < Object.keys(tasks).length) {
        changed = false;
        for (const taskId in tasks) {
            if (processedBackward.has(taskId)) continue;

            const t = tasks[taskId]!;
            const allSuccessorsProcessed = t.successors.every(sId => processedBackward.has(sId));

            if (allSuccessorsProcessed) {
                if (t.successors.length === 0) {
                    t.lf = maxEF;
                } else {
                    t.lf = Math.min(...t.successors.map(sId => tasks[sId]!.ls));
                }
                t.ls = t.lf - t.duracion;

                // 5. Cálculo de Holgura y Criticidad
                t.slack = t.ls - t.es;
                t.isCritical = Math.abs(t.slack) < 0.001;

                processedBackward.add(taskId);
                changed = true;
            }
        }
    }

    const results = Object.values(tasks);

    console.table(results.map(r => ({
        Nombre: r.nombre,
        ES: r.es.toFixed(1),
        EF: r.ef.toFixed(1),
        LS: r.ls.toFixed(1),
        LF: r.lf.toFixed(1),
        Holgura: r.slack.toFixed(1),
        Critica: r.isCritical ? 'SÍ' : 'NO'
    })));

    return results;
}

// Ejecución directa para pruebas
if (process.argv[1]?.includes('cpm-logic')) {
    (async () => {
        try {
            const espacios = await (prisma as any).espacio.findMany();
            if (espacios[0]) {
                await calculateCriticalPath(espacios[0].id);
            } else {
                console.log("No hay espacios en la base de datos. Ejecuta 'npm run seed' primero.");
            }
        } catch (error) {
            console.error("Error ejecutando CPM:", error);
        } finally {
            await (prisma as any).$disconnect();
        }
    })();
}

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';

const adapter = new PrismaLibSql({
    url: 'file:./dev.db',
});
const prisma = new PrismaClient({ adapter } as any);

async function main() {
    console.log('🧹 Limpiando espacios automáticos de Residencias Bucarey...');

    const proyecto = await (prisma as any).proyecto.findFirst({
        where: { nombre: 'RESIDENCIAS BUCAREY' }
    });

    if (proyecto) {
        // Eliminar tareas asociadas a los espacios del proyecto
        await (prisma as any).tarea.deleteMany({
            where: {
                espacio: {
                    proyectoId: proyecto.id
                }
            }
        });

        // Eliminar los espacios
        const deleted = await (prisma as any).espacio.deleteMany({
            where: { proyectoId: proyecto.id }
        });

        console.log(`✅ ${deleted.count} espacios eliminados. El proyecto está limpio y listo para carga manual.`);
    } else {
        console.log('⚠️ No se encontró el proyecto para limpiar.');
    }
}

main()
    .catch(e => console.error(e))
    .finally(() => (prisma as any).$disconnect());

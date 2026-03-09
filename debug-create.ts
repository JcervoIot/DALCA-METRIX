import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { createClient } from '@libsql/client';

async function test() {
    const adapter = new PrismaLibSql({
        url: 'file:./dev.db',
    });
    const prisma = new PrismaClient({ adapter } as any);

    try {
        console.log('Tentando crear proyecto...');
        const project = await (prisma as any).proyecto.create({
            data: {
                nombre: 'RESIDENCIAS BUCAREY',
                cliente: 'ADRIANA RODRIGUEZ'
            }
        });
        console.log('✅ Proyecto creado:', project);
    } catch (e: any) {
        console.error('❌ Error al crear proyecto:', e);
    } finally {
        await (prisma as any).$disconnect();
    }
}

test();

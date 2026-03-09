import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { createClient } from '@libsql/client';
import fs from 'fs';

async function main() {
    const client = createClient({ url: 'file:dev.db' });
    const adapter = new PrismaLibSql(client);
    const prisma = new PrismaClient({ adapter } as any);

    try {
        const projects = await (prisma as any).proyecto.findMany();
        const templates = await (prisma as any).actividadTemplate.findMany();
        const data = `PROJECTS COUNT: ${projects.length}\nTEMPLATES COUNT: ${templates.length}`;
        fs.writeFileSync('C:/Users/jcerv/OneDrive/Documents/DALCA/DALCA-METRIX/db_check_result.txt', data);
    } catch (e: any) {
        fs.writeFileSync('C:/Users/jcerv/OneDrive/Documents/DALCA/DALCA-METRIX/db_check_result.txt', 'ERROR: ' + e.message);
    } finally {
        await (prisma as any).$disconnect();
    }
}

main();

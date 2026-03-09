import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';

const adapter = new PrismaLibSql({
    url: 'file:./dev.db',
});
const prisma = new PrismaClient({ adapter } as any);

async function main() {
    console.log('🏗️ Configurando Geometrías para Residencias Bucarey (7 Espacios)...');

    // 1. Buscar el proyecto
    const proyecto = await (prisma as any).proyecto.findFirst({
        where: { nombre: 'RESIDENCIAS BUCAREY' }
    });

    if (!proyecto) {
        console.error('❌ No se encontró el proyecto RESIDENCIAS BUCAREY');
        return;
    }

    // 2. Buscar templates para asignar lógica base
    const tempLimpieza = await (prisma as any).actividadTemplate.findFirst({ where: { codigo: 'IMP-001' } });
    const tempInstalacion = await (prisma as any).actividadTemplate.findFirst({ where: { codigo: 'IMP-002' } });

    // 3. Definir los 7 espacios
    const espacios = [
        { nombre: 'Terraza Norte (Nivel 5)', area: 125.5, perimetro: 45, actividad: 'Impermeabilización con Manto' },
        { nombre: 'Fosa de Ascensores', area: 12.0, perimetro: 14, actividad: 'Limpieza e Imprimación' },
        { nombre: 'Tanque Subterráneo', area: 85.0, perimetro: 92, actividad: 'Impermeabilización Cristalina' },
        { nombre: 'Pasillo de Servicios', area: 42.0, perimetro: 38, actividad: 'Frisado de Paredes' },
        { nombre: 'Balcones Fachada Este', area: 28.5, perimetro: 60, actividad: 'Impermeabilización con AquaZero' },
        { nombre: 'Área de Maquinaria', area: 15.0, perimetro: 16, actividad: 'Limpieza e Imprimación' },
        { nombre: 'Muro Perimetral Sur', area: 210.0, perimetro: 105, actividad: 'Frisado de Paredes' }
    ];

    for (const esp of espacios) {
        // Crear el espacio
        const newEspacio = await (prisma as any).espacio.create({
            data: {
                nombre: esp.nombre,
                area: esp.area,
                perimetro: esp.perimetro,
                proyectoId: proyecto.id
            }
        });

        // Inyectar una actividad inicial si hay template disponible
        if (tempLimpieza) {
            await (prisma as any).tarea.create({
                data: {
                    nombre: `Fase Inicial: ${esp.actividad}`,
                    espacioId: newEspacio.id,
                    templateId: tempLimpieza.id,
                    duracionDias: Math.max(1, Math.ceil(esp.area / 50))
                }
            });
        }
    }

    console.log('✅ 7 Espacios configurados con éxito bajo Residencias Bucarey.');
}

main()
    .catch(e => console.error(e))
    .finally(() => (prisma as any).$disconnect());

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';

const adapter = new PrismaLibSql({
    url: 'file:./dev.db',
});
const prisma = new PrismaClient({ adapter } as any);

async function main() {
    console.log('🏗️ DalcaMetrix: Cargando Catálogo Maestro (Toxement & Construcción)...');

    // 1. MATERIALES (Toxement y Generales)
    const materiales = [
        { marca: 'Toxement', nombre: 'AquaZero 8 Años', unidad: 'CUÑETE', costo: 145.0, cat: 'Impermeabilización' },
        { marca: 'Toxement', nombre: 'Plastol 3500 (Aditivo)', unidad: 'GALÓN', costo: 32.5, cat: 'Aditivos' },
        { marca: 'Toxement', nombre: 'Euco Vandex AM-10L', unidad: 'SACO', costo: 85.0, cat: 'Impermeabilización Cristalina' },
        { marca: 'Toxement', nombre: 'EucoPlus Smart', unidad: 'KIT', costo: 110.0, cat: 'Impermeabilización' },
        { marca: 'Genérico', nombre: 'Cemento Gris PORTLAND', unidad: 'SACO', costo: 8.5, cat: 'Básicos' },
        { marca: 'Genérico', nombre: 'Arena Lavada', unidad: 'M3', costo: 25.0, cat: 'Agregados' },
        { marca: 'Genérico', nombre: 'Arrocillo', unidad: 'M3', costo: 28.0, cat: 'Agregados' },
        { marca: 'Genérico', nombre: 'Granson', unidad: 'M3', costo: 30.0, cat: 'Agregados' },
        { marca: 'Genérico', nombre: 'Malla de Refuerzo 5x5', unidad: 'ROLLO', costo: 45.0, cat: 'Refuerzos' },
        { marca: 'Toxement', nombre: 'Toxeseal', unidad: 'UNIDAD', costo: 15.0, cat: 'Selladores' }
    ];

    for (const m of materiales) {
        await (prisma as any).material.upsert({
            where: { nombre: m.nombre },
            update: { precioCosto: m.costo, marca: m.marca },
            create: {
                marca: m.marca,
                nombre: m.nombre,
                unidadComercial: m.unidad,
                precioCosto: m.costo,
                categoria: m.cat,
                contenidoNeto: 1,
                pesoBruto: 1
            }
        });
    }

    // 2. HERRAMIENTAS / EQUIPOS (Albañilería y Pintura)
    const herramientas = [
        { nombre: 'Cuchara de Albañil 9"', costo: 0.5, cat: 'Albañilería' },
        { nombre: 'Llana Metálica Lisa', costo: 0.5, cat: 'Albañilería' },
        { nombre: 'Nivel de Mano 24"', costo: 1.0, cat: 'Medición' },
        { nombre: 'Rodillo de Felpa 9"', costo: 0.75, cat: 'Pintura' },
        { nombre: 'Brocha de 4"', costo: 0.5, cat: 'Pintura' },
        { nombre: 'Mezcladora Eléctrica', costo: 15.0, cat: 'Maquinaria' },
        { nombre: 'Andamio Tubular (Cuerpo)', costo: 5.0, cat: 'Estructuras' }
    ];

    for (const h of herramientas) {
        await (prisma as any).equipo.upsert({
            where: { nombre: h.nombre },
            update: { costoDia: h.costo },
            create: { nombre: h.nombre, costoDia: h.costo }
        });
    }

    // 3. ACTIVIDADES TEMPLATE (Lógica Técnica)
    const actividades = [
        {
            codigo: 'ALB-01',
            nombre: 'Frisado de Paredes (Mortero)',
            rendimiento: 12,
            equipo: 'Cuchara de Albañil 9"'
        },
        {
            codigo: 'IMP-03',
            nombre: 'Impermeabilización con AquaZero',
            rendimiento: 25,
            equipo: 'Rodillo de Felpa 9"'
        },
        {
            codigo: 'CON-01',
            nombre: 'Vaciado de Losa (Con Aditivo)',
            rendimiento: 8,
            equipo: 'Mezcladora Eléctrica'
        }
    ];

    for (const a of actividades) {
        const eq = await (prisma as any).equipo.findUnique({ where: { nombre: a.equipo } });
        await (prisma as any).actividadTemplate.upsert({
            where: { codigo: a.codigo },
            update: { rendimientoM2Dia: a.rendimiento },
            create: {
                codigo: a.codigo,
                nombre: a.nombre,
                rendimientoM2Dia: a.rendimiento,
                equipos: eq ? { connect: { id: eq.id } } : undefined
            }
        });
    }

    console.log('✅ Catálogo Maestro inyectado con éxito.');
}

main()
    .catch(e => console.error(e))
    .finally(() => (prisma as any).$disconnect());

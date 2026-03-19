import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

// Seeds necesitan conexión directa (sin pgbouncer) para evitar P1010
const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

async function main() {
    console.log('🌱 Iniciando la siembra de datos para DalcaMetrix (PostgreSQL)...');

    // 1. LIMPIEZA DE BASE DE DATOS (Opcional, ten cuidado en prod)
    // await prisma.tarea.deleteMany();
    // await prisma.espacio.deleteMany();
    // await prisma.proyecto.deleteMany();
    // await prisma.templateInsumo.deleteMany();
    // await prisma.actividadTemplate.deleteMany();
    // await prisma.material.deleteMany();

    // ==========================================
    // BLOQUE 1: CATÁLOGO DE MATERIALES
    // ==========================================
    console.log('📦 Creando catálogo de materiales...');

    const matCemento = await prisma.material.upsert({
        where: { nombre: 'Cemento Gris Tipo Portland' },
        update: {},
        create: {
            nombre: 'Cemento Gris Tipo Portland',
            marca: 'Generico',
            unidadComercial: 'SACO',
            contenidoNeto: 42.5,
            unidadMedida: 'KG',
            pesoBruto: 42.5,
            categoria: 'CONSTRUCCION'
        }
    });

    const matArena = await prisma.material.upsert({
        where: { nombre: 'Arena Lavada' },
        update: {},
        create: {
            nombre: 'Arena Lavada',
            marca: 'Generico',
            unidadComercial: 'M3',
            contenidoNeto: 1,
            unidadMedida: 'M3',
            pesoBruto: 1600,
            categoria: 'CONSTRUCCION'
        }
    });

    const matPlastol = await prisma.material.upsert({
        where: { nombre: 'Aditivo Plastol (Plastificante)' },
        update: {},
        create: {
            nombre: 'Aditivo Plastol (Plastificante)',
            marca: 'Generico',
            unidadComercial: 'TAMBOR',
            contenidoNeto: 200,
            unidadMedida: 'LT',
            pesoBruto: 210,
            categoria: 'ADITIVO'
        }
    });

    const matFibra = await prisma.material.upsert({
        where: { nombre: 'Fibra de Polipropileno' },
        update: {},
        create: {
            nombre: 'Fibra de Polipropileno',
            marca: 'Generico',
            unidadComercial: 'BOLSA',
            contenidoNeto: 1,
            unidadMedida: 'KG',
            pesoBruto: 1,
            categoria: 'ADITIVO'
        }
    });

    const matElastomerico = await prisma.material.upsert({
        where: { nombre: 'Impermeabilizante Elastomérico Premium' },
        update: {},
        create: {
            nombre: 'Impermeabilizante Elastomérico Premium',
            marca: 'Generico',
            unidadComercial: 'CUÑETE',
            contenidoNeto: 20,
            unidadMedida: 'LT',
            pesoBruto: 22,
            categoria: 'IMPERMEABILIZANTE'
        }
    });

    // ==========================================
    // BLOQUE 2: PLANTILLAS PARAMÉTRICAS (APUs)
    // ==========================================
    console.log('⚙️ Creando Plantillas Paramétricas de Ingeniería...');

    // 2.1 Remoción de Manto
    const tplRemocion = await prisma.actividadTemplate.upsert({
        where: { codigo: 'APU-REM-001' },
        update: {},
        create: {
            codigo: 'APU-REM-001',
            nombre: 'Remoción de Manto Asfáltico Existente',
            arquetipo: 'AREA',
            variablesJSON: JSON.stringify([]),
            formulaVolumenBase: 'Area',
            rendimientoM2Dia: 40.0,
            categoria: 'DEMOLICION'
        }
    });

    // 2.2 Sobrepiso con Pendiente
    const tplSobrepiso = await prisma.actividadTemplate.upsert({
        where: { codigo: 'APU-SOB-001' },
        update: {},
        create: {
            codigo: 'APU-SOB-001',
            nombre: 'Sobrepiso de Nivelación con Aditivos (1% Pendiente)',
            arquetipo: 'VOLUMEN',
            variablesJSON: JSON.stringify([
                { id: 'esp_min', label: 'Espesor Mínimo en Sumidero (cm)', type: 'number' },
                { id: 'esp_max', label: 'Espesor Máximo (cm)', type: 'number' }
            ]),
            formulaVolumenBase: 'Area * (((esp_min + esp_max) / 2) / 100)',
            rendimientoM2Dia: 25.0,
            categoria: 'PREPARACION',
            insumosDinamicos: {
                create: [
                    { materialId: matCemento.id, formulaConsumo: 'ResultadoBase * 7 * 1.10' },
                    { materialId: matArena.id, formulaConsumo: 'ResultadoBase * 1.15' },
                    { materialId: matPlastol.id, formulaConsumo: '(ResultadoBase * 7 * 42.5) * 0.01' },
                    { materialId: matFibra.id, formulaConsumo: 'ResultadoBase * 0.6' }
                ]
            }
        }
    });

    // 2.3 Media Caña
    const tplMediaCana = await prisma.actividadTemplate.upsert({
        where: { codigo: 'APU-MED-001' },
        update: {},
        create: {
            codigo: 'APU-MED-001',
            nombre: 'Media Caña Perimetral de Mortero',
            arquetipo: 'LINEAL',
            variablesJSON: JSON.stringify([
                { id: 'cateto_cm', label: 'Dimensión del Cateto (cm)', type: 'number' }
            ]),
            formulaVolumenBase: 'Perimetro * ((cateto_cm / 100) * (cateto_cm / 100) / 2)',
            rendimientoM2Dia: 60.0,
            categoria: 'PREPARACION',
            insumosDinamicos: {
                create: [
                    { materialId: matCemento.id, formulaConsumo: 'ResultadoBase * 7 * 1.15' },
                    { materialId: matArena.id, formulaConsumo: 'ResultadoBase * 1.15' },
                    { materialId: matPlastol.id, formulaConsumo: '(ResultadoBase * 7 * 42.5) * 0.01' }
                ]
            }
        }
    });

    // 2.4 Impermeabilización Elastomérica
    const tplElastomerico = await prisma.actividadTemplate.upsert({
        where: { codigo: 'APU-IMP-001' },
        update: {},
        create: {
            codigo: 'APU-IMP-001',
            nombre: 'Sistema de Impermeabilización Elastomérica',
            arquetipo: 'AREA',
            variablesJSON: JSON.stringify([
                { id: 'manos', label: 'Número de Manos (Capas)', type: 'number' }
            ]),
            formulaVolumenBase: 'Area',
            rendimientoM2Dia: 80.0,
            categoria: 'IMPERMEABILIZACION',
            insumosDinamicos: {
                create: [
                    { materialId: matElastomerico.id, formulaConsumo: 'ResultadoBase * (0.5 * manos) * 1.05' }
                ]
            }
        }
    });

    // ==========================================
    // BLOQUE 3: PROYECTO "RESIDENCIAS BUCAREY"
    // ==========================================
    console.log('🏗️ Creando Proyecto Bucarey y asignando tareas...');

    const existingProyecto = await prisma.proyecto.findFirst({ where: { nombre: 'RESIDENCIAS BUCAREY' } });
    let proyecto: any = existingProyecto;
    if (!existingProyecto) {
        proyecto = await prisma.proyecto.create({
            data: {
                nombre: 'RESIDENCIAS BUCAREY',
                cliente: 'Junta de Condominio Bucarey',
                ubicacion: 'Urbanización El Parral',
                espacios: {
                    create: {
                        nombre: 'Techo Torre Principal',
                        area: 100.0,
                        perimetro: 40.0,
                        tareas: {
                            create: [
                                {
                                    nombre: '1. Retiro de manto',
                                    duracionDias: 2,
                                    templateId: tplRemocion.id,
                                    valoresDinamicos: JSON.stringify({})
                                },
                                {
                                    nombre: '2. Vaciado de Sobrepiso',
                                    duracionDias: 4,
                                    templateId: tplSobrepiso.id,
                                    valoresDinamicos: JSON.stringify({ "esp_min": 1, "esp_max": 5 })
                                },
                                {
                                    nombre: '3. Ejecución de Media Caña',
                                    duracionDias: 1,
                                    templateId: tplMediaCana.id,
                                    valoresDinamicos: JSON.stringify({ "cateto_cm": 3 })
                                },
                                {
                                    nombre: '4. Aplicación Elastomérica',
                                    duracionDias: 3,
                                    templateId: tplElastomerico.id,
                                    valoresDinamicos: JSON.stringify({ "manos": 3 })
                                }
                            ]
                        }
                    }
                }
            }
        });
    }

    console.log('✅ ¡Seed completado con éxito! El proyecto Bucarey está listo en Supabase.');
}

main()
    .catch((e) => {
        console.error('❌ Error ejecutando el seed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

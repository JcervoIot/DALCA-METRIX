/**
 * Script de siembra:  Mortero Nivelador Paramétrico
 * Crea la ActividadTemplate con sus insumos dinámicos enlazados
 * a los materiales existentes en el catálogo.
 *
 * Uso: npx ts-node --esm scripts/seed-mortero.ts
 * O:   npx tsx scripts/seed-mortero.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

// Para seeds usamos la conexión directa (sin pgbouncer) para evitar errores de acceso
const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

async function main() {
    console.log('🔍 Buscando materiales existentes...');

    // Buscar los materiales por nombre (los creados por prisma/seed.ts)
    const cemento = await (prisma as any).material.findFirst({
        where: { nombre: { contains: 'Cemento', mode: 'insensitive' } }
    });
    const arena = await (prisma as any).material.findFirst({
        where: { nombre: { contains: 'Arena', mode: 'insensitive' } }
    });
    const plastol = await (prisma as any).material.findFirst({
        where: {
            OR: [
                { nombre: { contains: 'Plastol', mode: 'insensitive' } },
                { nombre: { contains: 'Plastificante', mode: 'insensitive' } },
                { categoria: { equals: 'ADITIVO' } }
            ]
        }
    });

    console.log('📦 Materiales encontrados:');
    console.log('  Cemento  :', cemento ? `✅ ${cemento.nombre} (${cemento.id})` : '❌ NO ENCONTRADO');
    console.log('  Arena    :', arena ? `✅ ${arena.nombre} (${arena.id})` : '❌ NO ENCONTRADO');
    console.log('  Plastol  :', plastol ? `✅ ${plastol.nombre} (${plastol.id})` : '❌ NO ENCONTRADO - se omitirá');

    if (!cemento || !arena) {
        console.error('\n⛔  Faltan materiales críticos. Ejecuta primero: npx tsx prisma/seed.ts');
        process.exit(1);
    }

    // Evitar duplicados: verificar si ya existe el código
    const existing = await (prisma as any).actividadTemplate.findFirst({
        where: { nombre: { contains: 'Mortero Nivelador', mode: 'insensitive' } }
    });

    if (existing) {
        console.log(`\n⚠️  La plantilla "${existing.nombre}" ya existe (id: ${existing.id}). Actualizando...`);
        // Eliminar insumos antiguos y recrear
        await (prisma as any).templateInsumo.deleteMany({ where: { templateId: existing.id } });
    }

    // Construir la lista de insumos
    const insumos: any[] = [
        {
            materialId: cemento.id,
            formulaConsumo: 'ResultadoBase * 7 * 1.10'  // 7 sacos/m³ + 10% desperdicio
        },
        {
            materialId: arena.id,
            formulaConsumo: 'ResultadoBase * 1.15'       // 1 m³/m³ + 15% desperdicio
        }
    ];

    if (plastol) {
        insumos.push({
            materialId: plastol.id,
            formulaConsumo: '(ResultadoBase * 7 * 42.5) * 0.01'  // 1% del peso del cemento
        });
    }

    // Generar código único
    const lastPRE = await (prisma as any).actividadTemplate.findFirst({
        where: { codigo: { startsWith: 'PRE-' } },
        orderBy: { codigo: 'desc' }
    });
    let nextNum = 1;
    if (lastPRE) {
        const parts = lastPRE.codigo.split('-');
        if (parts.length > 1) {
            const num = parseInt(parts[1]);
            if (!isNaN(num)) nextNum = num + 1;
        }
    }
    const codigo = `PRE-${String(nextNum).padStart(3, '0')}`;

    const variablesJSON = JSON.stringify([
        { id: 'esp_min', label: 'Espesor Mínimo en Sumidero (cm)', type: 'number' },
        { id: 'esp_max', label: 'Espesor Máximo con Pendiente (cm)', type: 'number' }
    ]);

    const formulaVolumenBase = 'Area * (((esp_min + esp_max) / 2) / 100)';

    const upsertData = {
        codigo,
        nombre: 'Mortero Nivelador Paramétrico',
        descripcion: 'Sobrepiso de nivelación con mortero M-150, aditivos y pendiente calculada. Volumen promedio entre espesor mínimo y máximo.',
        categoria: 'PREPARACION',
        arquetipo: 'VOLUMEN',
        variablesJSON,
        formulaVolumenBase,
        rendimientoM2Dia: 25.0,
        insumosDinamicos: {
            create: insumos
        }
    };

    let template;
    if (existing) {
        template = await (prisma as any).actividadTemplate.update({
            where: { id: existing.id },
            data: {
                ...upsertData,
                codigo: existing.codigo, // mantener código original
            },
            include: { insumosDinamicos: { include: { material: true } } }
        });
        console.log(`\n✅ Plantilla ACTUALIZADA: ${template.nombre} [${template.codigo}]`);
    } else {
        template = await (prisma as any).actividadTemplate.create({
            data: upsertData,
            include: { insumosDinamicos: { include: { material: true } } }
        });
        console.log(`\n✅ Plantilla CREADA: ${template.nombre} [${template.codigo}]`);
    }

    console.log('');
    console.log('📋 Configuración:');
    console.log(`   Arquetipo       : ${template.arquetipo}`);
    console.log(`   Fórmula Base    : ${template.formulaVolumenBase}`);
    console.log(`   Variables       : ${template.variablesJSON}`);
    console.log(`   Rendimiento     : ${template.rendimientoM2Dia} m²/día`);
    console.log('');
    console.log('🧪 Verificación de cálculo (Espacio 100m², esp_min=1cm, esp_max=5cm):');
    const Area = 100;
    const esp_min = 1;
    const esp_max = 5;
    const ResultadoBase = Area * (((esp_min + esp_max) / 2) / 100);
    console.log(`   Area            : ${Area} m²`);
    console.log(`   ResultadoBase   : ${ResultadoBase.toFixed(4)} m³`);
    template.insumosDinamicos.forEach((ins: any) => {
        const fn = new Function('ResultadoBase', `"use strict"; return (${ins.formulaConsumo});`);
        const cantidad = fn(ResultadoBase);
        console.log(`   ${ins.material.nombre.padEnd(35)}: ${cantidad.toFixed(4)} ${ins.material.unidadComercial}`);
    });
    console.log('');
    console.log('🚀 El motor bom-calc.ts está listo para calcular con estas variables automáticamente.');
}

main()
    .catch(e => {
        console.error('\n❌ Error:', e.message);
        process.exit(1);
    })
    .finally(() => (prisma as any).$disconnect());

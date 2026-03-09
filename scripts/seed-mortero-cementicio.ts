/**
 * Script de siembra: Mortero cementicio de reparación
 * Crea/actualiza una ActividadTemplate con sus insumos dinámicos enlazados
 * a los materiales existentes en el catálogo (creándolos si faltan).
 *
 * Uso: npx tsx scripts/seed-mortero-cementicio.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

// Para seeds usamos la conexión directa (sin pgbouncer) para evitar errores de acceso
const pool = new pg.Pool({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as any);

async function ensureMaterial(opts: {
  search: string;
  fallback: {
    nombre: string;
    marca?: string;
    categoria?: string;
    unidadComercial?: string;
    contenidoNeto?: number;
    unidadMedida?: string;
    pesoBruto?: number;
    tipoRendimiento?: string;
    rendimientoTeorico?: number;
    desperdicioSugerido?: number;
    descripcion?: string;
  };
}) {
  const { search, fallback } = opts;

  let material = await (prisma as any).material.findFirst({
    where: { nombre: { contains: search, mode: 'insensitive' } },
  });

  if (!material) {
    console.log(`➕ Creando material de soporte para "${search}": ${fallback.nombre}`);
    material = await (prisma as any).material.create({
      data: {
        marca: 'Generico',
        unidadComercial: 'UNIDAD',
        contenidoNeto: 1,
        unidadMedida: 'UNIDAD',
        pesoBruto: 1,
        tipoRendimiento: 'M3_UNIDAD',
        rendimientoTeorico: 1,
        desperdicioSugerido: 0.05,
        ...fallback,
      },
    });
  }

  return material;
}

async function main() {
  console.log('🔍 Buscando/creando materiales para Mortero cementicio...');

  const cemento = await ensureMaterial({
    search: 'Cemento',
    fallback: {
      nombre: 'Cemento para mortero cementicio',
      categoria: 'CONSTRUCCION',
      unidadComercial: 'SACO',
      contenidoNeto: 42.5,
      unidadMedida: 'KG',
      pesoBruto: 42.5,
    },
  });

  const arena = await ensureMaterial({
    search: 'Arena Lavada',
    fallback: {
      nombre: 'Arena lavada para mortero cementicio',
      categoria: 'CONSTRUCCION',
      unidadComercial: 'M3',
      contenidoNeto: 1,
      unidadMedida: 'M3',
      pesoBruto: 1600,
    },
  });

  const piedra = await ensureMaterial({
    search: 'Piedra Picada',
    fallback: {
      nombre: 'Piedra picada para mortero cementicio',
      categoria: 'CONSTRUCCION',
      unidadComercial: 'M3',
      contenidoNeto: 1,
      unidadMedida: 'M3',
      pesoBruto: 1600,
    },
  });

  const fibra = await ensureMaterial({
    search: 'Maxten Fibras',
    fallback: {
      nombre: 'Maxten Fibras Sintéticas',
      marca: 'Toxement',
      categoria: 'MACROFIBRAS DE REFUERZO',
      unidadComercial: 'Bolsa',
      contenidoNeto: 1.8,
      unidadMedida: 'KG',
      pesoBruto: 1.85,
      tipoRendimiento: 'MANUAL',
      rendimientoTeorico: 1.0,
      desperdicioSugerido: 0.02,
    },
  });

  const plastol = await ensureMaterial({
    search: 'Plastol 3500',
    fallback: {
      nombre: 'Plastol 3500 Ultra',
      marca: 'Toxement',
      categoria: 'ADITIVO',
      unidadComercial: 'Envase',
      contenidoNeto: 10,
      unidadMedida: 'LT',
      pesoBruto: 10.5,
      tipoRendimiento: 'MANUAL',
      rendimientoTeorico: 1.0,
      desperdicioSugerido: 0.02,
    },
  });

  const vandex = await ensureMaterial({
    search: 'Vandex',
    fallback: {
      nombre: 'Euco Vandex AM 10L',
      marca: 'Toxement',
      categoria: 'ADITIVO',
      unidadComercial: 'Envase',
      contenidoNeto: 10,
      unidadMedida: 'LT',
      pesoBruto: 10.5,
      tipoRendimiento: 'MANUAL',
      rendimientoTeorico: 1.0,
      desperdicioSugerido: 0.02,
    },
  });

  console.log('📦 Materiales vinculados:');
  console.log('  Cemento      :', cemento.nombre);
  console.log('  Arena lavada :', arena.nombre);
  console.log('  Piedra picada:', piedra.nombre);
  console.log('  Macro fibra  :', fibra.nombre);
  console.log('  Plastol 3500 :', plastol.nombre);
  console.log('  Vandex AM10L :', vandex.nombre);

  // Evitar duplicados: verificar si ya existe la plantilla
  const existing = await (prisma as any).actividadTemplate.findFirst({
    where: { nombre: { contains: 'Mortero cementicio', mode: 'insensitive' } },
  });

  if (existing) {
    console.log(`\n⚠️  La plantilla "${existing.nombre}" ya existe (id: ${existing.id}). Actualizando insumos...`);
    await (prisma as any).templateInsumo.deleteMany({ where: { templateId: existing.id } });
  }

  const variablesJSON = JSON.stringify([
    { id: 'espesor_cm', label: 'Espesor de capa (cm)', type: 'number' },
  ]);

  // Volumen base: Area * (espesor_cm / 100) => m3 de mortero
  const formulaVolumenBase = 'Area * (espesor_cm / 100)';

  // Parámetros base de dosificación de cemento para mortero
  const sacosCementoPorM3 = 7;
  const factorDesperdicioCemento = 1.10;

  // Aditivos cementicios acoplados al consumo de cemento (por saco)
  // Mantienen el equivalente aproximado de la configuración previa,
  // pero ahora quedan explícitamente referidos a sacos de cemento.
  const plastolLtPorSaco = 0.30 / (sacosCementoPorM3 * factorDesperdicioCemento);
  const vandexLtPorSaco = 0.10 / (sacosCementoPorM3 * factorDesperdicioCemento);

  const insumos: any[] = [
    {
      materialId: cemento.id,
      formulaConsumo: `ResultadoBase * ${sacosCementoPorM3} * ${factorDesperdicioCemento}`, // 7 sacos/m3 + 10% desperdicio
    },
    {
      materialId: arena.id,
      formulaConsumo: 'ResultadoBase * 1.15', // 1 m3/m3 + 15% desperdicio
    },
    {
      materialId: piedra.id,
      formulaConsumo: 'ResultadoBase * 0.60', // 0.6 m3 de piedra por m3 (valor inicial)
    },
    {
      materialId: fibra.id,
      formulaConsumo: 'ResultadoBase * 0.60', // 0.6 kg por m3 (ajustable)
    },
    {
      materialId: plastol.id,
      formulaConsumo: `(ResultadoBase * ${sacosCementoPorM3} * ${factorDesperdicioCemento}) * ${plastolLtPorSaco.toFixed(6)}`,
    },
    {
      materialId: vandex.id,
      formulaConsumo: `(ResultadoBase * ${sacosCementoPorM3} * ${factorDesperdicioCemento}) * ${vandexLtPorSaco.toFixed(6)}`,
    },
  ];

  // Generar código único por categoría REPARACION
  const lastTpl = await (prisma as any).actividadTemplate.findFirst({
    where: { codigo: { startsWith: 'REP-' } },
    orderBy: { codigo: 'desc' },
  });

  let nextNum = 1;
  if (lastTpl) {
    const parts = String(lastTpl.codigo).split('-');
    if (parts.length > 1) {
      const num = parseInt(parts[1]);
      if (!isNaN(num)) nextNum = num + 1;
    }
  }

  const codigo = existing ? existing.codigo : `REP-${String(nextNum).padStart(3, '0')}`;

  const upsertData = {
    codigo,
    nombre: 'Mortero cementicio de reparación',
    descripcion:
      'Mortero cementicio para reparaciones y nivelaciones locales, con fibras y aditivos, aplicado sobre UDO impermeabilizadas.',
    categoria: 'REPARACION',
    arquetipo: 'VOLUMEN',
    variablesJSON,
    formulaVolumenBase,
    rendimientoM2Dia: 25.0,
    insumosDinamicos: {
      create: insumos,
    },
  };

  let template;
  if (existing) {
    template = await (prisma as any).actividadTemplate.update({
      where: { id: existing.id },
      data: {
        ...upsertData,
        codigo: existing.codigo,
      },
      include: { insumosDinamicos: { include: { material: true } } },
    });
    console.log(`\n✅ Plantilla ACTUALIZADA: ${template.nombre} [${template.codigo}]`);
  } else {
    template = await (prisma as any).actividadTemplate.create({
      data: upsertData,
      include: { insumosDinamicos: { include: { material: true } } },
    });
    console.log(`\n✅ Plantilla CREADA: ${template.nombre} [${template.codigo}]`);
  }

  console.log('');
  console.log('📋 Configuración Mortero cementicio:');
  console.log(`   Arquetipo       : ${template.arquetipo}`);
  console.log(`   Fórmula Base    : ${template.formulaVolumenBase}`);
  console.log(`   Variables       : ${template.variablesJSON}`);
  console.log(`   Rendimiento     : ${template.rendimientoM2Dia} m²/día`);

  console.log('');
  console.log('🔎 Insumos configurados:');
  for (const ins of template.insumosDinamicos) {
    console.log(
      `   - ${ins.material.nombre} :: fórmula = ${ins.formulaConsumo}`,
    );
  }

  console.log('\n🚀 Seed de Mortero cementicio completado.');
}

main()
  .catch((e) => {
    console.error('\n❌ Error en seed-mortero-cementicio:', e.message);
    process.exit(1);
  })
  .finally(async () => {
    await (prisma as any).$disconnect();
  });

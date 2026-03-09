/**
 * seed-via-api.ts
 * Crea los materiales base y la plantilla "Mortero Nivelador Paramétrico"
 * usando la API REST del backend (http://localhost:3002) en lugar de Prisma directo.
 * 
 * Uso: npx tsx scripts/seed-via-api.ts
 */

const API = 'http://localhost:3002/api';

async function post(path: string, body: object) {
    const res = await fetch(`${API}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!res.ok) {
        const err = await res.text();
        throw new Error(`POST ${path} → ${res.status}: ${err}`);
    }
    return res.json();
}

async function get(path: string): Promise<any[]> {
    const res = await fetch(`${API}${path}`);
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return res.json();
}

async function main() {
    console.log('🌱 DalcaMetrix — Seed vía API REST\n');

    // ──────────────────────────────────────────────────
    // 1. MATERIALES BASE (si no existen)
    // ──────────────────────────────────────────────────
    console.log('📦 Verificando catálogo de materiales...');
    const existing = await get('/materials');
    const byName = (n: string) => existing.find((m: any) => m.nombre.toLowerCase().includes(n.toLowerCase()));

    let matCemento = byName('Cemento');
    let matArena = byName('Arena');
    let matPlastol = byName('Plastol') || byName('Plastificante') || byName('Aditivo');

    if (!matCemento) {
        matCemento = await post('/materials', {
            nombre: 'Cemento Gris Tipo Portland',
            marca: 'Generico',
            unidadComercial: 'SACO',
            contenidoNeto: 42.5,
            unidadMedida: 'KG',
            pesoBruto: 42.5,
            categoria: 'CONSTRUCCION',
            rendimientoTeorico: 0,
            desperdicioSugerido: 0.10,
        });
        console.log(`  ✅ Cemento creado  (id: ${matCemento.id})`);
    } else {
        console.log(`  ♻️  Cemento ya existe (id: ${matCemento.id})`);
    }

    if (!matArena) {
        matArena = await post('/materials', {
            nombre: 'Arena Lavada',
            marca: 'Generico',
            unidadComercial: 'M3',
            contenidoNeto: 1,
            unidadMedida: 'M3',
            pesoBruto: 1600,
            categoria: 'CONSTRUCCION',
            rendimientoTeorico: 0,
            desperdicioSugerido: 0.15,
        });
        console.log(`  ✅ Arena creada    (id: ${matArena.id})`);
    } else {
        console.log(`  ♻️  Arena ya existe (id: ${matArena.id})`);
    }

    if (!matPlastol) {
        matPlastol = await post('/materials', {
            nombre: 'Aditivo Plastol (Plastificante)',
            marca: 'Generico',
            unidadComercial: 'TAMBOR',
            contenidoNeto: 200,
            unidadMedida: 'LT',
            pesoBruto: 210,
            categoria: 'ADITIVO',
            rendimientoTeorico: 0,
            desperdicioSugerido: 0.05,
        });
        console.log(`  ✅ Plastol creado  (id: ${matPlastol.id})`);
    } else {
        console.log(`  ♻️  Plastol ya existe (id: ${matPlastol.id})`);
    }

    // ──────────────────────────────────────────────────
    // 2. PLANTILLA: MORTERO NIVELADOR PARAMÉTRICO
    // ──────────────────────────────────────────────────
    console.log('\n⚙️  Creando plantilla paramétrica...');

    const variablesJSON = [
        { id: 'esp_min', label: 'Espesor Mínimo en Sumidero (cm)' },
        { id: 'esp_max', label: 'Espesor Máximo con Pendiente (cm)' },
    ];

    const template = await post('/templates', {
        nombre: 'Mortero Nivelador Paramétrico',
        descripcion: 'Sobrepiso de nivelación M-150 con aditivos y pendiente calculada. El volumen se obtiene del promedio geométrico entre espesor mínimo y máximo.',
        categoria: 'PREPARACION',
        arquetipo: 'VOLUMEN',
        formulaVolumenBase: 'Area * (((esp_min + esp_max) / 2) / 100)',
        rendimientoM2Dia: 25.0,
        variablesJSON,
        insumosDinamicos: [
            {
                materialId: matCemento.id,
                formulaConsumo: 'ResultadoBase * 7 * 1.10',     // 7 sacos/m³ + 10% desperdicio
            },
            {
                materialId: matArena.id,
                formulaConsumo: 'ResultadoBase * 1.15',          // 1 m³/m³ + 15% desperdicio
            },
            {
                materialId: matPlastol.id,
                formulaConsumo: '(ResultadoBase * 7 * 42.5) * 0.01', // 1% del peso del cemento
            },
        ],
    });

    console.log(`\n✅ Plantilla creada exitosamente:`);
    console.log(`   ID        : ${template.id}`);
    console.log(`   Código    : ${template.codigo}`);
    console.log(`   Nombre    : ${template.nombre}`);
    console.log(`   Arquetipo : ${template.arquetipo}`);
    console.log(`   Fórmula   : ${template.formulaVolumenBase}`);
    console.log(`   Rendim.   : ${template.rendimientoM2Dia} m²/día`);
    console.log(`   Variables : ${template.variablesJSON}`);
    console.log(`   Insumos   : ${template.insumosDinamicos?.length ?? 0} enlazados`);

    // ──────────────────────────────────────────────────
    // 3. VERIFICACIÓN BOM EN SECO (sin BD)
    // ──────────────────────────────────────────────────
    console.log('\n🧪 Verificación BOM — Espacio 100m², esp_min=1cm, esp_max=5cm:');
    const Area = 100, esp_min = 1, esp_max = 5;
    const ResultadoBase = Area * (((esp_min + esp_max) / 2) / 100);

    const calculos = [
        { mat: 'Cemento Gris Tipo Portland', formula: 'ResultadoBase * 7 * 1.10', unidad: 'SACO' },
        { mat: 'Arena Lavada', formula: 'ResultadoBase * 1.15', unidad: 'M3' },
        { mat: 'Aditivo Plastol', formula: '(ResultadoBase * 7 * 42.5) * 0.01', unidad: 'TAMBOR' },
    ];

    console.log(`   Area          : ${Area} m²`);
    console.log(`   ResultadoBase : ${ResultadoBase.toFixed(4)} m³`);
    calculos.forEach(({ mat, formula, unidad }) => {
        // eslint-disable-next-line no-new-func
        const fn = new Function('ResultadoBase', `"use strict"; return (${formula});`);
        const qty = (fn as any)(ResultadoBase);
        console.log(`   ${mat.padEnd(35)}: ${qty.toFixed(4)} ${unidad}`);
    });

    console.log('\n🚀 El motor bom-calc.ts resolverá estas cantidades automáticamente cuando se asigne la tarea.');
}

main().catch(e => {
    console.error('\n❌ Error:', e.message);
    process.exit(1);
});

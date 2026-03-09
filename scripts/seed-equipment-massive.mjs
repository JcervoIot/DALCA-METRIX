const API = 'http://127.0.0.1:3002/api/equipment';

const ITEMS = [
  // PINTURA
  { codigo: 'PNT-004', nombre: 'Extensor telescopico', categoria: 'PINTURA', tarifaDiaria: 6, tipoPertenencia: 'PROPIO', descripcion: 'Extension para rodillo en altura' },
  { codigo: 'PNT-005', nombre: 'Compresor para pintura', categoria: 'PINTURA', tarifaDiaria: 30, tipoPertenencia: 'ALQUILADO', descripcion: 'Compresor para pistola de pintura' },
  { codigo: 'PNT-006', nombre: 'Escalera multiproposito', categoria: 'PINTURA', tarifaDiaria: 10, tipoPertenencia: 'PROPIO', descripcion: 'Escalera plegable para interiores y fachadas' },
  { codigo: 'PNT-007', nombre: 'Pistola HVLP', categoria: 'PINTURA', tarifaDiaria: 20, tipoPertenencia: 'ALQUILADO', descripcion: 'Aplicacion de acabados finos' },
  { codigo: 'PNT-008', nombre: 'Batidor electrico de pintura', categoria: 'PINTURA', tarifaDiaria: 12, tipoPertenencia: 'PROPIO', descripcion: 'Homogeneizacion de pintura' },

  // ALBANILERIA
  { codigo: 'ALB-004', nombre: 'Regla vibratoria', categoria: 'ALBANILERIA', tarifaDiaria: 42, tipoPertenencia: 'ALQUILADO', descripcion: 'Nivelacion de superficies de concreto' },
  { codigo: 'ALB-005', nombre: 'Taladro percutor', categoria: 'ALBANILERIA', tarifaDiaria: 16, tipoPertenencia: 'PROPIO', descripcion: 'Perforacion en concreto y bloque' },
  { codigo: 'ALB-006', nombre: 'Cortadora de ceramica', categoria: 'ALBANILERIA', tarifaDiaria: 18, tipoPertenencia: 'PROPIO', descripcion: 'Corte de piezas ceramicas' },
  { codigo: 'ALB-007', nombre: 'Rotomartillo demoledor', categoria: 'ALBANILERIA', tarifaDiaria: 48, tipoPertenencia: 'ALQUILADO', descripcion: 'Demoliciones puntuales en obra' },
  { codigo: 'ALB-008', nombre: 'Nivel laser', categoria: 'ALBANILERIA', tarifaDiaria: 25, tipoPertenencia: 'PROPIO', descripcion: 'Trazado y nivelacion de ejes' },

  // IMPERMEABILIZACION
  { codigo: 'IMP-004', nombre: 'Rodillo para membrana liquida', categoria: 'IMPERMEABILIZACION', tarifaDiaria: 9, tipoPertenencia: 'PROPIO', descripcion: 'Aplicacion de membranas liquidas' },
  { codigo: 'IMP-005', nombre: 'Detector de humedad', categoria: 'IMPERMEABILIZACION', tarifaDiaria: 26, tipoPertenencia: 'ALQUILADO', descripcion: 'Inspeccion de humedad superficial' },
  { codigo: 'IMP-006', nombre: 'Aspiradora industrial', categoria: 'IMPERMEABILIZACION', tarifaDiaria: 24, tipoPertenencia: 'PROPIO', descripcion: 'Limpieza de polvo antes de aplicacion' },
  { codigo: 'IMP-007', nombre: 'Caldera fundidora de asfalto', categoria: 'IMPERMEABILIZACION', tarifaDiaria: 70, tipoPertenencia: 'ALQUILADO', descripcion: 'Fusion de asfalto para sistemas tradicionales' },
  { codigo: 'IMP-008', nombre: 'Rasqueta industrial', categoria: 'IMPERMEABILIZACION', tarifaDiaria: 7, tipoPertenencia: 'PROPIO', descripcion: 'Preparacion y limpieza de juntas' },

  // EQUIPOS_CONSTRUCCION
  { codigo: 'CON-004', nombre: 'Generador electrico 8kVA', categoria: 'EQUIPOS_CONSTRUCCION', tarifaDiaria: 65, tipoPertenencia: 'ALQUILADO', descripcion: 'Alimentacion electrica en obra' },
  { codigo: 'CON-005', nombre: 'Planta electrica 15kVA', categoria: 'EQUIPOS_CONSTRUCCION', tarifaDiaria: 95, tipoPertenencia: 'ALQUILADO', descripcion: 'Respaldo para maquinaria pesada' },
  { codigo: 'CON-006', nombre: 'Torre de iluminacion', categoria: 'EQUIPOS_CONSTRUCCION', tarifaDiaria: 58, tipoPertenencia: 'ALQUILADO', descripcion: 'Iluminacion para jornada nocturna' },
  { codigo: 'CON-007', nombre: 'Carretilla reforzada', categoria: 'EQUIPOS_CONSTRUCCION', tarifaDiaria: 5, tipoPertenencia: 'PROPIO', descripcion: 'Traslado de material liviano y pesado' },
  { codigo: 'CON-008', nombre: 'Vibrocompactador de placa', categoria: 'EQUIPOS_CONSTRUCCION', tarifaDiaria: 52, tipoPertenencia: 'ALQUILADO', descripcion: 'Compactacion de capa base' },

  // ELECTRICIDAD
  { codigo: 'ELE-001', nombre: 'Multimetro digital', categoria: 'ELECTRICIDAD', tarifaDiaria: 8, tipoPertenencia: 'PROPIO', descripcion: 'Medicion de voltaje y continuidad' },
  { codigo: 'ELE-002', nombre: 'Pinza amperimetrica', categoria: 'ELECTRICIDAD', tarifaDiaria: 10, tipoPertenencia: 'PROPIO', descripcion: 'Medicion de corriente sin contacto' },
  { codigo: 'ELE-003', nombre: 'Dobladora de tuberia EMT', categoria: 'ELECTRICIDAD', tarifaDiaria: 14, tipoPertenencia: 'PROPIO', descripcion: 'Conformado de canalizaciones' },
  { codigo: 'ELE-004', nombre: 'Taladro magnetico', categoria: 'ELECTRICIDAD', tarifaDiaria: 50, tipoPertenencia: 'ALQUILADO', descripcion: 'Perforacion en estructuras metalicas' },

  // PLOMERIA
  { codigo: 'PLO-001', nombre: 'Roscadora de tuberia', categoria: 'PLOMERIA', tarifaDiaria: 35, tipoPertenencia: 'ALQUILADO', descripcion: 'Roscado de tuberia galvanizada' },
  { codigo: 'PLO-002', nombre: 'Cortatubos profesional', categoria: 'PLOMERIA', tarifaDiaria: 11, tipoPertenencia: 'PROPIO', descripcion: 'Corte limpio de tuberia PVC y cobre' },
  { codigo: 'PLO-003', nombre: 'Bomba de prueba hidrostatica', categoria: 'PLOMERIA', tarifaDiaria: 28, tipoPertenencia: 'ALQUILADO', descripcion: 'Pruebas de presion en redes' },
  { codigo: 'PLO-004', nombre: 'Termofusora PPR', categoria: 'PLOMERIA', tarifaDiaria: 20, tipoPertenencia: 'PROPIO', descripcion: 'Union de tuberia termofusionable' },

  // SOLDADURA Y METAL
  { codigo: 'SOL-001', nombre: 'Maquina de soldar inversora', categoria: 'SOLDADURA', tarifaDiaria: 40, tipoPertenencia: 'PROPIO', descripcion: 'Soldadura SMAW en estructura' },
  { codigo: 'SOL-002', nombre: 'Equipo de oxicorte', categoria: 'SOLDADURA', tarifaDiaria: 55, tipoPertenencia: 'ALQUILADO', descripcion: 'Corte de perfiles y placas' },
  { codigo: 'SOL-003', nombre: 'Esmeril angular 7in', categoria: 'SOLDADURA', tarifaDiaria: 14, tipoPertenencia: 'PROPIO', descripcion: 'Desbaste y corte de metal' },
  { codigo: 'SOL-004', nombre: 'Soldadora MIG', categoria: 'SOLDADURA', tarifaDiaria: 62, tipoPertenencia: 'ALQUILADO', descripcion: 'Soldadura de alta productividad' },
];

async function request(url, options = {}) {
  const response = await fetch(url, options);
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();
  return { ok: response.ok, status: response.status, data };
}

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

async function main() {
  const existingResponse = await request(API, { method: 'GET' });
  if (!existingResponse.ok) {
    console.error('No se pudo consultar el catalogo actual:', existingResponse.status, existingResponse.data);
    process.exit(1);
  }

  const existing = Array.isArray(existingResponse.data) ? existingResponse.data : [];
  const existingCodes = new Set(existing.map((item) => normalize(item.codigo)).filter(Boolean));
  const existingNames = new Set(existing.map((item) => normalize(item.nombre)).filter(Boolean));

  let created = 0;
  let skipped = 0;
  const failed = [];

  for (const item of ITEMS) {
    const codeKey = normalize(item.codigo);
    const nameKey = normalize(item.nombre);

    if ((codeKey && existingCodes.has(codeKey)) || (nameKey && existingNames.has(nameKey))) {
      skipped += 1;
      continue;
    }

    const result = await request(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(item),
    });

    if (result.ok) {
      created += 1;
      existingCodes.add(codeKey);
      existingNames.add(nameKey);
    } else {
      failed.push(`${item.codigo} ${item.nombre} -> ${result.status} ${JSON.stringify(result.data)}`);
    }
  }

  const finalResponse = await request(API, { method: 'GET' });
  const finalItems = Array.isArray(finalResponse.data) ? finalResponse.data : [];

  const byCategory = {};
  const byOwnership = {};

  for (const item of finalItems) {
    const cat = String(item.categoria || 'SIN_CATEGORIA');
    const own = String(item.tipoPertenencia || 'SIN_TIPO');
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    byOwnership[own] = (byOwnership[own] || 0) + 1;
  }

  console.log('CREADOS=', created);
  console.log('OMITIDOS=', skipped);
  console.log('FALLIDOS=', failed.length);
  if (failed.length) {
    for (const err of failed) console.log(' !', err);
  }

  console.log('TOTAL_FINAL=', finalItems.length);
  console.log('POR_CATEGORIA=', JSON.stringify(byCategory));
  console.log('POR_PERTENENCIA=', JSON.stringify(byOwnership));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

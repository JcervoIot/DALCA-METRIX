import fs from 'fs';
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const CONNECTION_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!CONNECTION_URL) {
  console.error('ERROR: Debes definir DIRECT_URL o DATABASE_URL en el entorno o en un .env');
  process.exit(1);
}

const client = new Client({ connectionString: CONNECTION_URL });

const query = `
  SELECT
    cat.id AS categoria_id,
    cat.nombre AS categoria,
    fam.id AS familia_id,
    fam.nombre AS familia,
    sub.id AS subfamilia_id,
    sub.nombre AS subfamilia
  FROM "MaterialCategoria" cat
  LEFT JOIN "MaterialFamiliaTecnica" fam ON fam."categoriaId" = cat.id
  LEFT JOIN "MaterialSubfamiliaTecnica" sub ON sub."familiaId" = fam.id
  ORDER BY cat.nombre, fam.nombre, sub.nombre
`;

async function run() {
  await client.connect();
  try {
    const res = await client.query(query);
    const rows = res.rows || [];
    const headers = ['categoria_id','categoria','familia_id','familia','subfamilia_id','subfamilia'];

    const escape = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      if (s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
      if (s.includes(',') || s.includes('\n')) return `"${s}"`;
      return s;
    };

    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(headers.map(h => escape(r[h])).join(','));
    }

    const outPath = 'categorias_familias_subfamilias.csv';
    fs.writeFileSync(outPath, lines.join('\n'));
    console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
  } finally {
    await client.end();
  }
}

run().catch(err => { console.error('Error:', err); process.exit(2); });
import fs from 'fs';
import { Client } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const CONNECTION_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!CONNECTION_URL) {
  console.error('ERROR: Debes definir DIRECT_URL o DATABASE_URL en el entorno o en un .env');
  process.exit(1);
}

const client = new Client({ connectionString: CONNECTION_URL });

const query = `
  SELECT
    cat.id AS categoria_id,
    cat.nombre AS categoria,
    fam.id AS familia_id,
    fam.nombre AS familia,
    sub.id AS subfamilia_id,
    sub.nombre AS subfamilia
  FROM "MaterialCategoria" cat
  LEFT JOIN "MaterialFamiliaTecnica" fam ON fam."categoriaId" = cat.id
  LEFT JOIN "MaterialSubfamiliaTecnica" sub ON sub."familiaId" = fam.id
  ORDER BY cat.nombre, fam.nombre, sub.nombre
`;

async function run() {
  await client.connect();
  try {
    const res = await client.query(query);
    const rows = res.rows || [];
    const headers = ['categoria_id','categoria','familia_id','familia','subfamilia_id','subfamilia'];

    const escape = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      if (s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
      if (s.includes(',') || s.includes('\n')) return `"${s}"`;
      return s;
    };

    const lines = [headers.join(',')];
    for (const r of rows) {
      lines.push(headers.map(h => escape(r[h])).join(','));
    }

    const outPath = 'categorias_familias_subfamilias.csv';
    fs.writeFileSync(outPath, lines.join('\n'));
    console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
  } finally {
    await client.end();
  }
}

run().catch(err => { console.error('Error:', err); process.exit(2); });

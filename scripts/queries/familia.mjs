import fs from 'fs';
import { withClient } from './db.mjs';

export async function listFamilias() {
  return withClient(async client => {
    const res = await client.query(
      `SELECT f.id, f.nombre, f."categoriaId", c.nombre AS categoria_nombre
       FROM "MaterialFamiliaTecnica" f
       LEFT JOIN "MaterialCategoria" c ON c.id = f."categoriaId"
       ORDER BY c.nombre, f.nombre`
    );
    return res.rows;
  });
}

export async function printFamilias() {
  const rows = await listFamilias();
  console.log('ID\tNOMBRE\tCATEGORIA_ID\tCATEGORIA');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.categoriaId||''}\t${r.categoria_nombre||''}`);
}

export async function exportFamiliasCsv(outPath = 'familias.csv') {
  const rows = await listFamilias();
  const headers = ['id','nombre','categoriaId','categoria_nombre'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}
import fs from 'fs';
import { withClient } from './db.mjs';

export async function listFamilias() {
  return withClient(async client => {
    const res = await client.query(
      `SELECT f.id, f.nombre, f."categoriaId", c.nombre AS categoria_nombre
       FROM "MaterialFamiliaTecnica" f
       LEFT JOIN "MaterialCategoria" c ON c.id = f."categoriaId"
       ORDER BY c.nombre, f.nombre`
    );
    return res.rows;
  });
}

export async function printFamilias() {
  const rows = await listFamilias();
  console.log('ID\tNOMBRE\tCATEGORIA_ID\tCATEGORIA');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.categoriaId||''}\t${r.categoria_nombre||''}`);
}

export async function exportFamiliasCsv(outPath = 'familias.csv') {
  const rows = await listFamilias();
  const headers = ['id','nombre','categoriaId','categoria_nombre'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}

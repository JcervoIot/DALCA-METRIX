import fs from 'fs';
import { withClient } from './db.mjs';

export async function listCategorias() {
  return withClient(async client => {
    const res = await client.query('SELECT id, nombre, "creadoEn" FROM "MaterialCategoria" ORDER BY nombre');
    return res.rows;
  });
}

export async function printCategorias() {
  const rows = await listCategorias();
  console.log('ID\tNOMBRE\tCREADO_EN');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.creadoEn || ''}`);
}

export async function exportCategoriasCsv(outPath = 'categorias.csv') {
  const rows = await listCategorias();
  const headers = ['id','nombre','creadoEn'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}
import fs from 'fs';
import { withClient } from './db.mjs';

export async function listCategorias() {
  return withClient(async client => {
    const res = await client.query('SELECT id, nombre, "creadoEn" FROM "MaterialCategoria" ORDER BY nombre');
    return res.rows;
  });
}

export async function printCategorias() {
  const rows = await listCategorias();
  console.log('ID\tNOMBRE\tCREADO_EN');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.creadoEn || ''}`);
}

export async function exportCategoriasCsv(outPath = 'categorias.csv') {
  const rows = await listCategorias();
  const headers = ['id','nombre','creadoEn'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}

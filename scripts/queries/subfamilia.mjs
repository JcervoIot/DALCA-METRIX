import fs from 'fs';
import { withClient } from './db.mjs';

export async function listSubfamilias() {
  return withClient(async client => {
    const res = await client.query(
      `SELECT s.id, s.nombre, s."familiaId", f.nombre AS familia_nombre, f."categoriaId"
       FROM "MaterialSubfamiliaTecnica" s
       LEFT JOIN "MaterialFamiliaTecnica" f ON f.id = s."familiaId"
       ORDER BY f.nombre, s.nombre`
    );
    return res.rows;
  });
}

export async function printSubfamilias() {
  const rows = await listSubfamilias();
  console.log('ID\tNOMBRE\tFAMILIA_ID\tFAMILIA');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.familiaId||''}\t${r.familia_nombre||''}`);
}

export async function exportSubfamiliasCsv(outPath = 'subfamilias.csv') {
  const rows = await listSubfamilias();
  const headers = ['id','nombre','familiaId','familia_nombre','categoriaId'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}
import fs from 'fs';
import { withClient } from './db.mjs';

export async function listSubfamilias() {
  return withClient(async client => {
    const res = await client.query(
      `SELECT s.id, s.nombre, s."familiaId", f.nombre AS familia_nombre, f."categoriaId"
       FROM "MaterialSubfamiliaTecnica" s
       LEFT JOIN "MaterialFamiliaTecnica" f ON f.id = s."familiaId"
       ORDER BY f.nombre, s.nombre`
    );
    return res.rows;
  });
}

export async function printSubfamilias() {
  const rows = await listSubfamilias();
  console.log('ID\tNOMBRE\tFAMILIA_ID\tFAMILIA');
  for (const r of rows) console.log(`${r.id}\t${r.nombre}\t${r.familiaId||''}\t${r.familia_nombre||''}`);
}

export async function exportSubfamiliasCsv(outPath = 'subfamilias.csv') {
  const rows = await listSubfamilias();
  const headers = ['id','nombre','familiaId','familia_nombre','categoriaId'];
  const escape = v => v==null? '': String(v).replace(/"/g,'""');
  const lines = [headers.join(',')];
  for (const r of rows) lines.push(headers.map(h => (String(r[h]||'')).includes(',') ? `"${escape(r[h])}"` : escape(r[h])).join(','));
  fs.writeFileSync(outPath, lines.join('\n'));
  console.log(`CSV escrito: ${outPath} (${rows.length} filas)`);
}

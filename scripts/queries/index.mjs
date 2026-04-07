#!/usr/bin/env node
import { exportCategoriasCsv, printCategorias } from './categoria.mjs';
import { exportFamiliasCsv, printFamilias } from './familia.mjs';
import { exportSubfamiliasCsv, printSubfamilias } from './subfamilia.mjs';

const arg = (k, def) => {
  const i = process.argv.indexOf(k);
  if (i === -1) return def;
  return process.argv[i+1] || true;
};

async function usage() {
  console.log('Uso: node scripts/queries/index.mjs [all|categorias|familias|subfamilias] [--print] [--csv]');
  process.exit(1);
}

async function run() {
  const target = process.argv[2] || 'all';
  const doPrint = process.argv.includes('--print');
  const doCsv = process.argv.includes('--csv');

  if (target === 'all' || target === 'categorias') {
    if (doPrint) await printCategorias();
    if (doCsv) await exportCategoriasCsv('categorias.csv');
  }
  if (target === 'all' || target === 'familias') {
    if (doPrint) await printFamilias();
    if (doCsv) await exportFamiliasCsv('familias.csv');
  }
  if (target === 'all' || target === 'subfamilias') {
    if (doPrint) await printSubfamilias();
    if (doCsv) await exportSubfamiliasCsv('subfamilias.csv');
  }

  if (!doPrint && !doCsv) {
    console.log('Nada para hacer. Añade --print y/o --csv.');
  }
}

run().catch(err => { console.error(err); process.exit(2); });
#!/usr/bin/env node
import { exportCategoriasCsv, printCategorias } from './categoria.mjs';
import { exportFamiliasCsv, printFamilias } from './familia.mjs';
import { exportSubfamiliasCsv, printSubfamilias } from './subfamilia.mjs';

const arg = (k, def) => {
  const i = process.argv.indexOf(k);
  if (i === -1) return def;
  return process.argv[i+1] || true;
};

async function usage() {
  console.log('Uso: node scripts/queries/index.mjs [all|categorias|familias|subfamilias] [--print] [--csv]');
  process.exit(1);
}

async function run() {
  const target = process.argv[2] || 'all';
  const doPrint = process.argv.includes('--print');
  const doCsv = process.argv.includes('--csv');

  if (target === 'all' || target === 'categorias') {
    if (doPrint) await printCategorias();
    if (doCsv) await exportCategoriasCsv('categorias.csv');
  }
  if (target === 'all' || target === 'familias') {
    if (doPrint) await printFamilias();
    if (doCsv) await exportFamiliasCsv('familias.csv');
  }
  if (target === 'all' || target === 'subfamilias') {
    if (doPrint) await printSubfamilias();
    if (doCsv) await exportSubfamiliasCsv('subfamilias.csv');
  }

  if (!doPrint && !doCsv) {
    console.log('Nada para hacer. Añade --print y/o --csv.');
  }
}

run().catch(err => { console.error(err); process.exit(2); });

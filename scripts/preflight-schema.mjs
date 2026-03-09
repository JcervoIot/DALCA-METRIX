import 'dotenv/config';
import pg from 'pg';

const { Client } = pg;

const REQUIRED_COLUMNS = {
  Equipo: ['codigo', 'categoria', 'tarifaDiaria', 'tipoPertenencia', 'descripcion'],
};

async function getTableColumns(client, tableName) {
  const result = await client.query(
    `SELECT column_name
     FROM information_schema.columns
     WHERE table_name = $1
     ORDER BY ordinal_position`,
    [tableName]
  );

  return new Set(result.rows.map((row) => row.column_name));
}

async function main() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;

  if (!connectionString) {
    console.error('❌ Preflight DB: falta DIRECT_URL o DATABASE_URL en el entorno.');
    process.exit(1);
  }

  const client = new Client({ connectionString });

  try {
    await client.connect();

    const issues = [];

    for (const [tableName, requiredColumns] of Object.entries(REQUIRED_COLUMNS)) {
      const existing = await getTableColumns(client, tableName);
      const missing = requiredColumns.filter((column) => !existing.has(column));

      if (missing.length > 0) {
        issues.push({ tableName, missing });
      }
    }

    if (issues.length > 0) {
      console.error('❌ Preflight DB: esquema incompatible con DALCA-METRIX.');
      for (const issue of issues) {
        console.error(`   - Tabla ${issue.tableName}: faltan columnas ${issue.missing.join(', ')}`);
      }
      console.error('ℹ️ Ejecuta: node tmp/fix_equipo_columns.js');
      process.exit(1);
    }

    console.log('✅ Preflight DB: esquema compatible.');
  } catch (error) {
    console.error('❌ Preflight DB: error validando esquema.');
    console.error(error?.message || error);
    process.exit(1);
  } finally {
    await client.end().catch(() => undefined);
  }
}

main();

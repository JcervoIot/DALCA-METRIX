import 'dotenv/config';
import pg from 'pg';

const conn = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!conn) {
  console.error('ERROR: DIRECT_URL or DATABASE_URL not set');
  process.exit(2);
}

const pool = new pg.Pool({ connectionString: conn, ssl: { rejectUnauthorized: false } });

(async () => {
  try {
    const client = await pool.connect();
    const res = await client.query('SELECT 1');
    console.log('OK', res.rows);
    client.release();
    await pool.end();
    process.exit(0);
  } catch (e) {
    console.error('ERROR', e);
    try { await pool.end(); } catch {}
    process.exit(1);
  }
})();

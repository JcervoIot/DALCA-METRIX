import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config();

const CONNECTION_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!CONNECTION_URL) {
  console.error('ERROR: define DIRECT_URL o DATABASE_URL en .env o en el entorno');
  process.exit(1);
}

export async function withClient(fn) {
  const client = new Client({ connectionString: CONNECTION_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
import dotenv from 'dotenv';
import { Client } from 'pg';

dotenv.config();

const CONNECTION_URL = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!CONNECTION_URL) {
  console.error('ERROR: define DIRECT_URL o DATABASE_URL en .env o en el entorno');
  process.exit(1);
}

export async function withClient(fn) {
  const client = new Client({ connectionString: CONNECTION_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/**
 * Creates the database named in DB_NAME if it does not exist yet.
 * Connects to the default "postgres" maintenance database to do so.
 */
import { Client } from "pg";
import { dbConfigFromEnv } from "../src/lib/db";

async function main() {
  const dbName = process.env.DB_NAME;
  if (!dbName) throw new Error("DB_NAME is not set. Copy .env.example to .env first.");

  const client = new Client(dbConfigFromEnv("postgres"));
  await client.connect();
  try {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
    if (rowCount) {
      console.log(`Database "${dbName}" already exists.`);
    } else {
      // Identifiers cannot be parameterised; quote it safely.
      await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
      console.log(`Created database "${dbName}".`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

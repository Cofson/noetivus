export const migrationSql = `CREATE TABLE IF NOT EXISTS organizations(id TEXT PRIMARY KEY,key_hash TEXT UNIQUE NOT NULL); CREATE TABLE IF NOT EXISTS execution_summaries(org TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,payload JSONB NOT NULL,PRIMARY KEY(org,id));`;
export async function migrate(client) {
  await client.query("BEGIN");
  try {
    await client.query(migrationSql);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  }
}

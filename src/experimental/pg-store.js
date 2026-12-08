import { migrate } from "./postgres.js";
import { hash } from "../core.js";
export class PostgresStore {
  constructor(client) {
    this.client = client;
  }
  async init() {
    await migrate(this.client);
  }
  async authenticate(key) {
    if (typeof key !== "string") return;
    return (
      await this.client.query(
        "SELECT id FROM organizations WHERE key_hash=$1",
        [hash(key)],
      )
    ).rows[0]?.id;
  }
  async ingest(org, run) {
    const r = await this.client.query(
      "INSERT INTO execution_summaries(org,id,payload) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING",
      [org, run.id, JSON.stringify(run)],
    );
    return r.rowCount;
  }
  async runs(org) {
    return (
      await this.client.query(
        "SELECT payload FROM execution_summaries WHERE org=$1",
        [org],
      )
    ).rows.map((r) => r.payload);
  }
}

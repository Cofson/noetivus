import { discoverOllama, reconcile } from "./discovery.js";
import { initRegistry, recordModels, listModels } from "./registry.js";
export async function discoveryCycle(db, org, options = {}) {
  initRegistry(db);
  const current = await discoverOllama(options);
  const previous = listModels(db, org);
  const known = new Set(
    previous.map((m) => JSON.stringify([m.provider, m.model, m.version])),
  );
  const added = current.filter(
    (m) => !known.has(JSON.stringify([m.provider, m.model, m.version])),
  );
  recordModels(db, org, current);
  return added;
}

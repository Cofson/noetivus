import { normalize } from "./adapters.js";
export function agentSummary(event, meta) {
  return normalize(event, meta);
}

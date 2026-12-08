import { createHash } from "node:crypto";
export function chooseStrategy({
  runId,
  baseline,
  candidate,
  canaryPercent = 0,
  enabled = false,
}) {
  if (!enabled || !candidate) return baseline;
  if (candidate.state === "active") return candidate;
  if (candidate.state !== "canary") return baseline;
  if (
    typeof runId !== "string" ||
    !Number.isFinite(canaryPercent) ||
    canaryPercent < 0 ||
    canaryPercent > 100
  )
    throw Error("Invalid rollout");
  const bucket =
    (createHash("sha256").update(runId).digest().readUInt32BE() / 2 ** 32) *
    100;
  return bucket < canaryPercent ? candidate : baseline;
}

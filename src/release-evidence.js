import { createHash } from "node:crypto";
export function releaseEvidence({ commit, artifacts }) {
  if (!/^[a-f0-9]{40}$/.test(commit ?? "") || !Array.isArray(artifacts))
    throw Error("Invalid release evidence");
  const required = [
    "ci",
    "liveBenchmark",
    "independentHoldout",
    "agentIntegration",
    "sandboxIsolation",
    "securityReview",
  ];
  const evidence = required.map((kind) => {
    const matches = artifacts.filter((a) => a.kind === kind);
    const a = matches[0];
    const valid =
      matches.length === 1 &&
      a.commit === commit &&
      typeof a.content === "string" &&
      a.content.trim().length > 0 &&
      a.reviewed === true &&
      a.passed === true;
    return {
      kind,
      accepted: valid,
      sha256: valid
        ? createHash("sha256").update(a.content).digest("hex")
        : null,
    };
  });
  return {
    commit,
    ready: evidence.every((e) => e.accepted),
    evidence,
    limitations:
      "Operator attestations only; hashes do not prove correctness or authenticity",
  };
}

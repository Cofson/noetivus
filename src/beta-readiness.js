export function betaReadiness(evidence) {
  const required = [
    "ci",
    "liveBenchmark",
    "independentHoldout",
    "agentIntegration",
    "sandboxIsolation",
    "securityReview",
  ];
  const missing = required.filter(
    (k) => !Object.hasOwn(evidence ?? {}, k) || evidence[k] !== true,
  );
  return { ready: missing.length === 0, missing };
}

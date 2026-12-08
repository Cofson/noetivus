export function validateRelease({
  checks,
  required = [
    "unit",
    "integration",
    "security",
    "performance",
    "provider-fixtures",
  ],
}) {
  const missing = required.filter((k) => checks[k] !== true);
  return { ready: missing.length === 0, missing };
}

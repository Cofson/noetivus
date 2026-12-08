const permissions = {
  viewer: ["read"],
  operator: ["read", "ingest"],
  admin: ["read", "ingest", "manage"],
};
export function authorize(actor, org, action) {
  return (
    !!actor &&
    typeof org === "string" &&
    org.length > 0 &&
    actor.org === org &&
    Object.hasOwn(permissions, actor.role) &&
    permissions[actor.role].includes(action)
  );
}
export function auditRecord({
  actor,
  org,
  action,
  outcome,
  at = new Date().toISOString(),
}) {
  if (!authorize(actor, org, action)) throw Error("Unauthorized");
  if (!["success", "failure"].includes(outcome)) throw Error("Invalid outcome");
  return { actor: actor.id, org, action, outcome, at };
}

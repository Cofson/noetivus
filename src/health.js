export function readiness(db) {
  try {
    db.prepare("SELECT 1 AS ok").get();
    return { ready: true };
  } catch {
    return { ready: false };
  }
}

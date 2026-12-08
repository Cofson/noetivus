export async function verifySandbox(job, { runner } = {}) {
  if (typeof runner !== "function") throw Error("Isolated runner required");
  if (typeof job?.id !== "string" || !job.id) throw Error("Invalid job");
  const result = await runner(job, {
    network: false,
    timeoutMs: 30000,
    memoryMb: 256,
  });
  return {
    verified:
      result?.isolated === true &&
      result?.exitCode === 0 &&
      result?.timedOut === false,
  };
}

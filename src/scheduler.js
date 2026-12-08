export function startScheduler(
  task,
  { intervalMs = 60000, onError = () => {} } = {},
) {
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1000)
    throw Error("Invalid interval");
  let stopped = false,
    timer,
    active;
  const tick = () => {
    if (stopped) return;
    active = Promise.resolve()
      .then(task)
      .catch(onError)
      .finally(() => {
        if (!stopped) timer = setTimeout(tick, intervalMs);
      });
  };
  tick();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await active;
  };
}

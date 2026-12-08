import { createHash } from "node:crypto";
export function validationManifest(training, holdout) {
  const digest = (t) =>
    createHash("sha256")
      .update(
        JSON.stringify([t.question, t.context?.map((i) => [i.path, i.text])]),
      )
      .digest("hex");
  const train = new Set(training.map(digest));
  if (
    !training.length ||
    !holdout.length ||
    holdout.some((t) => train.has(digest(t)))
  )
    throw Error("Empty or overlapping datasets");
  return { training: training.map(digest), holdout: holdout.map(digest) };
}

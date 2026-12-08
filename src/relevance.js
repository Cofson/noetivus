const words = (s) =>
  new Set(
    (s.toLowerCase().match(/[a-z_][a-z_0-9]*/g) || []).filter(
      (w) =>
        w.length > 2 &&
        ![
          "the",
          "and",
          "for",
          "with",
          "what",
          "return",
          "code",
          "function",
        ].includes(w),
    ),
  );
export function rankContext(question, items) {
  const q = words(question);
  return items.map((i) => {
    const terms = words(i.text + " " + (i.path || ""));
    return {
      ...i,
      required: i.required === true,
      priority:
        [...q].filter((w) => terms.has(w)).length /
        Math.sqrt(Math.max(1, terms.size)),
    };
  });
}

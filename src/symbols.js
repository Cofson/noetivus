// Lightweight declaration matching, not a JavaScript parser.
export function symbolRoots(question, items) {
  const terms = new Set(question.match(/[A-Za-z_$][\w$]*/g) || []);
  return items.filter((i) =>
    [
      ...i.text.matchAll(
        /\bexport\s+(?:async\s+)?(?:function|class|const|let|var)\s+([\w$]+)/g,
      ),
    ].some((m) => terms.has(m[1])),
  );
}

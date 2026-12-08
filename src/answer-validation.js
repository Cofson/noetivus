export function validateAnswer(response, expected, type = "exact") {
  if (
    ![
      "exact",
      "identifier",
      "json",
      "algorithm-list",
      "javascript-literal",
      "yes-no",
    ].includes(type)
  )
    throw Error("Unknown answer type");
  if (typeof response !== "string" || typeof expected !== "string")
    return false;
  if (type === "exact") return response.trim() === expected;
  const unwrap = (s) => {
    s = s.trim();
    const fence = s.match(
      /^\x60\x60\x60(?:json|text)?[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i,
    );
    if (fence) return fence[1].trim();
    const inline = s.match(/^\x60([^\x60\r\n]+)\x60$/);
    return inline ? inline[1].trim() : s;
  };
  if (type === "javascript-literal") {
    const literal = (s) => {
      const v = s.trim();
      const m = v.match(
        /^\x60\x60\x60(?:javascript|js)[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i,
      );
      const compact = v.match(
        /^\x60\x60\x60(null|undefined|true|false)\x60\x60\x60$/,
      );
      return m ? m[1].trim() : compact ? compact[1] : unwrap(v);
    };
    const a = literal(response),
      e = literal(expected);
    return /^(?:null|undefined|true|false)$/.test(e) && a === e;
  }
  if (type === "yes-no") {
    const normalize = (s) => {
      const m = unwrap(s).match(/^(yes|no)\.?$/i);
      return m ? m[1].toLowerCase() : null;
    };
    const a = normalize(response),
      e = normalize(expected);
    return e !== null && a === e;
  }
  const a = unwrap(response),
    e = unwrap(expected);
  if (type === "identifier") return a === e;
  if (type === "json") {
    try {
      return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(e));
    } catch {
      return false;
    }
  }
  const normalize = (s) =>
    s
      .split(",")
      .map((x) => {
        x = x.trim();
        return /^sha-?256$/i.test(x) ? "sha256" : x;
      })
      .join(",");
  return normalize(a) === normalize(e);
}

export function diagnoseAnswer(response, expected, type = "exact") {
  const passed = validateAnswer(response, expected, type);
  if (passed)
    return {
      passed,
      category:
        response.trim() === expected ? "exact-match" : "normalized-match",
    };
  if (typeof response !== "string" || !response.trim())
    return { passed, category: "missing-answer" };
  if (type === "json") {
    const raw = response
      .trim()
      .replace(
        /^\x60\x60\x60(?:json|text)?[ \t]*\r?\n([\s\S]*?)\r?\n\x60\x60\x60$/i,
        "$1",
      )
      .replace(/^\x60([^\x60\r\n]+)\x60$/, "$1");
    try {
      JSON.parse(raw);
    } catch {
      return { passed, category: "invalid-json" };
    }
  }
  return { passed, category: "answer-mismatch" };
}

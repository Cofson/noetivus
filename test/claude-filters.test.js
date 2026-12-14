// Tests for specs/session-filters.md (folder, branch and time filters and the
// JSON contract used by spec-council's `actual` command).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  claudeReport,
  parseWindowTime,
  SCHEMA_VERSION,
} from "../src/claude-report.js";

const usage = {
  input_tokens: 1000,
  cache_read_input_tokens: 0,
  output_tokens: 500,
};
let n = 0;
const msg = ({
  session = "s1",
  cwd = "/work/app",
  branch = "main",
  time = "2026-12-14T10:00:00.000Z",
} = {}) => ({
  type: "assistant",
  sessionId: session,
  cwd,
  gitBranch: branch,
  timestamp: time,
  message: { id: "m" + n++, model: "claude-sonnet-5-5", content: [], usage },
});
const report = (events, opts) => claudeReport([{ events }], opts);

test("REQ-001: --cwd keeps the folder and its subfolders, not sibling prefixes", () => {
  const r = report(
    [
      msg({ session: "a", cwd: "/work/app" }),
      msg({ session: "b", cwd: "/work/app/packages/api" }),
      msg({ session: "c", cwd: "/work/app2" }),
      msg({ session: "d", cwd: "/elsewhere" }),
    ],
    { cwds: ["/work/app"] },
  );
  assert.equal(r.totals.sessions, 2);
  assert.equal(r.totals.messages, 2);
});

test("REQ-001: several folders (worktrees) are combined", () => {
  const r = report(
    [
      msg({ session: "a", cwd: "/work/app" }),
      msg({ session: "b", cwd: "/work/app-spec-x" }),
    ],
    { cwds: ["/work/app", "/work/app-spec-x"] },
  );
  assert.equal(r.totals.sessions, 2);
});

test("REQ-001: relative paths and symlinks resolve to the same folder", () => {
  const dir = mkdtempSync(join(tmpdir(), "noetivus-cwd-"));
  const real = join(dir, "repo");
  mkdirSync(real);
  symlinkSync(real, join(dir, "link"));
  const r = report([msg({ cwd: real })], { cwds: [join(dir, "link")] });
  assert.equal(r.totals.messages, 1);
});

test("REQ-001: no raw path appears anywhere in the output", () => {
  const r = report([msg({ cwd: "/Users/alice/secret-project" })], {
    cwds: ["/Users/alice/secret-project"],
    branch: "main",
  });
  const text = JSON.stringify(r);
  assert.ok(!text.includes("secret-project"));
  assert.ok(!text.includes("/Users/alice"));
  assert.equal(r.filters.folders, 1);
});

test("REQ-002: --branch counts only messages on that branch, also within one session", () => {
  const r = report(
    [
      msg({ session: "s", branch: "spec/x", time: "2026-12-14T10:00:00Z" }),
      msg({ session: "s", branch: "main", time: "2026-12-14T11:00:00Z" }),
      msg({ session: "t", branch: "main" }),
    ],
    { branch: "spec/x" },
  );
  assert.equal(r.totals.sessions, 1);
  assert.equal(r.totals.messages, 1);
  assert.equal(r.sessions[0].partial, true);
});

test("REQ-002: stops with a clear error when transcripts have no branch field", () => {
  const old = msg();
  delete old.gitBranch;
  assert.throws(
    () => report([old], { branch: "main" }),
    /no message in range records a git branch/,
  );
});

test("REQ-003: since and until accept dates and ISO date-times with a zone", () => {
  const events = [
    msg({ session: "a", time: "2026-12-14T08:59:00Z" }),
    msg({ session: "b", time: "2026-12-14T09:30:00Z" }),
    msg({ session: "c", time: "2026-12-14T20:00:00Z" }),
  ];
  const r = report(events, {
    since: "2026-12-14T10:00:00+01:00",
    until: "2026-12-14T19:00:00Z",
  });
  assert.equal(r.totals.messages, 1);
  assert.equal(r.window.until, "2026-12-14T19:00:00Z");
});

test("REQ-003: date-only until is the end of that day in local time", () => {
  const end = parseWindowTime("2026-12-14", "until");
  assert.equal(end, new Date(2026, 11, 14, 23, 59, 59, 999).getTime());
  // Date-only since keeps its existing meaning.
  assert.equal(
    parseWindowTime("2026-12-14", "since"),
    Date.parse("2026-12-14"),
  );
});

test("REQ-003: rejects times without a zone and malformed values", () => {
  assert.throws(
    () => parseWindowTime("2026-12-14T10:00:00", "since"),
    /Invalid since/,
  );
  assert.throws(() => parseWindowTime("yesterday", "until"), /Invalid until/);
});

test("REQ-004: JSON contract fields are present and stable", () => {
  const r = report(
    [
      msg({ session: "a", time: "2026-12-14T10:00:00Z" }),
      msg({ session: "a", time: "2026-12-14T12:00:00Z" }),
    ],
    {
      cwds: ["/work/app"],
      branch: "main",
      since: "2026-12-14",
      until: "2026-12-14T23:00:00Z",
    },
  );
  assert.equal(r.schema_version, SCHEMA_VERSION);
  assert.deepEqual(Object.keys(r.filters).sort(), [
    "branch",
    "folders",
    "since",
    "until",
  ]);
  assert.deepEqual(Object.keys(r.window).sort(), ["since", "until"]);
  assert.equal(r.sessions.length, 1);
  assert.deepEqual(Object.keys(r.sessions[0]).sort(), [
    "costUsd",
    "first",
    "id",
    "last",
    "messages",
    "partial",
    "tokens",
    "toolCalls",
  ]);
  assert.deepEqual(Object.keys(r.sessions[0].tokens).sort(), [
    "cacheWrite",
    "cachedRead",
    "input",
    "output",
  ]);
  assert.equal(r.sessions[0].first, "2026-12-14T10:00:00Z");
  assert.equal(r.sessions[0].last, "2026-12-14T12:00:00Z");
  assert.equal(r.sessions[0].tokens.input, 2000);
  assert.ok(r.sessions[0].costUsd > 0);
  for (const key of [
    "totals",
    "tokens",
    "costUsd",
    "pricing",
    "recommendations",
  ])
    assert.ok(key in r, "missing " + key);
  // The contract document lists the same per-session fields.
  const doc = readFileSync(
    new URL("../docs/json-contract.md", import.meta.url),
    "utf8",
  );
  for (const f of Object.keys(r.sessions[0]))
    assert.ok(doc.includes("`" + f + "`"), "json-contract.md misses " + f);
});

test("REQ-004: without filters the report keeps its previous shape (no sessions list)", () => {
  const r = report([msg()], {});
  assert.equal(r.sessions, undefined);
  assert.equal(r.schema_version, SCHEMA_VERSION);
});

test("REQ-005: sessions with messages outside the filters are flagged partial", () => {
  const r = report(
    [
      msg({ session: "s", time: "2026-12-13T10:00:00Z" }),
      msg({ session: "s", time: "2026-12-14T10:00:00Z" }),
      msg({ session: "whole", time: "2026-12-14T11:00:00Z" }),
    ],
    { since: "2026-12-14", branch: "main" },
  );
  const byPartial = Object.fromEntries(r.sessions.map((s) => [s.partial, s]));
  assert.equal(r.totals.partialSessions, 1);
  assert.ok(byPartial.true && byPartial.false);
});

test("CLI: filters, text note for partial sessions, and --share without the sessions list", () => {
  const dir = mkdtempSync(join(tmpdir(), "noetivus-cli-"));
  const projects = join(dir, "projects", "p");
  mkdirSync(projects, { recursive: true });
  const lines = [
    msg({
      session: "s",
      cwd: "/work/app",
      branch: "spec/x",
      time: "2026-12-14T10:00:00Z",
    }),
    msg({
      session: "s",
      cwd: "/work/app",
      branch: "main",
      time: "2026-12-14T11:00:00Z",
    }),
  ];
  writeFileSync(
    join(projects, "s.jsonl"),
    lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
  );
  const script = new URL("../scripts/claude-report.js", import.meta.url)
    .pathname;
  const run = (...a) =>
    execFileSync(
      process.execPath,
      [script, join(dir, "projects"), "--all", ...a],
      { encoding: "utf8" },
    );
  const json = JSON.parse(
    run("--cwd", "/work/app", "--branch", "spec/x", "--json"),
  );
  assert.equal(json.totals.messages, 1);
  assert.equal(json.sessions.length, 1);
  const text = run("--cwd", "/work/app", "--branch", "spec/x");
  assert.match(text, /1 session\(s\) also had messages outside the filters/);
  const share = join(dir, "share.json");
  run("--branch", "spec/x", "--share", share);
  const shared = JSON.parse(readFileSync(share, "utf8"));
  assert.equal(shared.sessions, undefined);
  assert.equal(shared.filters.branch.length, 8); // hashed, not the name
});

test("CLI: --json larger than 64 KB arrives whole through a pipe", () => {
  const dir = mkdtempSync(join(tmpdir(), "noetivus-big-"));
  const projects = join(dir, "projects", "p");
  mkdirSync(projects, { recursive: true });
  const lines = [];
  for (let i = 0; i < 600; i++)
    lines.push(
      msg({ session: "s" + i, cwd: "/work/app", time: "2026-12-14T10:00:00Z" }),
    );
  writeFileSync(
    join(projects, "big.jsonl"),
    lines.map((l) => JSON.stringify(l)).join("\n") + "\n",
  );
  const script = new URL("../scripts/claude-report.js", import.meta.url)
    .pathname;
  const out = execFileSync(
    process.execPath,
    [script, join(dir, "projects"), "--all", "--cwd", "/work/app", "--json"],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  assert.ok(out.length > 64 * 1024, "report should exceed 64 KB");
  assert.equal(JSON.parse(out).sessions.length, 600);
});

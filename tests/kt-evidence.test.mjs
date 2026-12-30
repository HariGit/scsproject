import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveRef, verifyModule } from "../src/kt-evidence.js";

const extract = {
  classes: { Sample: { body: "public class Sample {\r\n    Integer limitValue = 5;\r\n}" } },
  coverage: [{ name: "Sample", covered: 1 }]
};
const module = (refs, claims = {}) => ({ refs, ...claims });
const good = { label: "Limit", class: "Sample", lines: [2, 2], expect: "limitValue   = 5" };

test("accepts citations that match code and org metadata", () => {
  const org = { label: "Coverage", org: "coverage", expect: "\"covered\":1" };
  assert.deepEqual(verifyModule(module({ good, org }, { rules: [{ cite: ["good", "org"] }] }), extract), []);
  assert.deepEqual(resolveRef(module({ good }), extract, "good").lines, [{ number: 2, text: "    Integer limitValue = 5;" }]);
});

test("accepts project files, row counts, and statements that say who confirmed them", () => {
  const folder = {
    files: { script: { path: "tools/load.py", body: "first\nupsert(rows)" } },
    counts: { matched: { path: "log.csv", column: "key", values: { Name: 3 } } }
  };
  const refs = {
    file: { label: "Load", file: "script", lines: [2, 2], expect: "upsert(rows)" },
    count: { label: "Matches", count: "matched", expect: "\"Name\":3" },
    said: { label: "Go-live", statement: "Completed", by: "Owner", date: "2026-01-01" }
  };
  assert.deepEqual(verifyModule(module(refs, { facts: [{ cite: ["file", "count", "said"] }] }), folder), []);
  assert.equal(resolveRef(module(refs), folder, "file").source, "tools/load.py");
  const anonymous = module({ said: { label: "Go-live", statement: "Completed" } });
  assert.match(verifyModule(anonymous, folder)[0], /who confirmed it/);
});

test("reports a citation when the source code has changed", () => {
  const changed = { classes: { Sample: { body: "public class Sample {\n    Integer limitValue = 9;\n}" } } };
  assert.match(verifyModule(module({ good }), changed)[0], /no longer matches/);
});

test("reports missing classes, bad line ranges, and references with nothing to check", () => {
  const problems = verifyModule(module({
    missing: { ...good, class: "Gone" },
    range: { ...good, lines: [2, 40] },
    unchecked: { ...good, expect: undefined }
  }), extract);
  assert.equal(problems.length, 3);
});

test("reports claims with unknown or empty evidence at any depth", () => {
  const problems = verifyModule(module({ good }, { flow: { nodes: [{ cite: ["nope"] }, { cite: [] }] } }), extract);
  assert.match(problems[0], /flow\.nodes\[0\] cites unknown reference "nope"/);
  assert.match(problems[1], /flow\.nodes\[1\] has no evidence/);
});

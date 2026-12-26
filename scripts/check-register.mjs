import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import assert from "node:assert/strict";
const read = (f) => readFileSync(f, "utf8").replaceAll("\r", "");
const tasks = "docs/MASTER-TODO.md",
  status = "docs/PROJECT-STATUS.md";
const rows = new Map(),
  ids = new Map();
const cells = (line) =>
  line
    .split("|")
    .slice(1, -1)
    .map((x) => x.trim());
let group;
for (const line of read(tasks).split("\n")) {
  if (line === "## Source reconciliation") break;
  if (line.startsWith("## ")) {
    group = line.slice(3);
    continue;
  }
  if (!line.startsWith("|") || /^\|\s*(ID\s*\||[-:])/.test(line)) continue;
  const values = cells(line);
  assert.equal(values.length, 6, line);
  const [id, stage, priority, deps] = values;
  assert.match(id, /^[A-Z]{2,8}\d{2,}$/);
  assert(!ids.has(id), "Duplicate " + id);
  assert.match(priority, /^P[0-5] · (S|M|L|XL)$/);
  ids.set(id, deps === "-" ? [] : deps.split(", "));
  if (!rows.has(group)) rows.set(group, []);
  rows.get(group).push(stage);
}
function visit(id, path = []) {
  assert(ids.has(id), "Unknown dependency " + id);
  assert(!path.includes(id), "Cycle " + [...path, id].join(" > "));
  for (const dep of ids.get(id)) visit(dep, [...path, id]);
}
for (const id of ids.keys()) visit(id);
const dashboard = read(status)
  .split("\n")
  .filter((line) => line.startsWith("| "))
  .map(cells);
const stages = dashboard[0].slice(2);
assert(ids.size > 0 && stages.includes("Completed"));
rows.set("All", [...rows.values()].flat());
for (const [area, items] of rows) {
  const row = dashboard.find((r) => r[0] === area);
  assert(row, "Missing area " + area);
  assert(
    items.every((s) => stages.includes(s)),
    area + " has an unknown status",
  );
  assert.deepEqual(
    row.slice(1).map(Number),
    [items.length, ...stages.map((s) => items.filter((v) => v === s).length)],
    area,
  );
}
let links = 0;
for (const f of [
  tasks,
  status,
  "AGENTS.md",
  "CONTRIBUTING.md",
  "docs/ROADMAP.md",
  "docs/personal-library-capacity.md",
  "docs/architecture/scaling.md",
  "docs/development/workflow.md",
  "docs/development/templates.md",
  "docs/development/agent-roles.md",
  "docs/development/protection.md",
  "docs/development/skills-verification.md",
  "SKILLS.md",
]) {
  for (const [, url] of read(f).matchAll(/\]\(([^)]+)\)/g)) {
    if (/^(https?:|#)/.test(url)) continue;
    const target = resolve(dirname(f), decodeURIComponent(url.split("#")[0]));
    assert(existsSync(target), f + " has missing file " + url);
    links++;
  }
}
console.log(
  "Verified",
  ids.size,
  "task IDs, dependencies and counts, plus",
  links,
  "local file references.",
);

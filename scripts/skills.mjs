// Read only repository-owned skill files. Never invoke a model or run a skill.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import assert from "node:assert/strict";

const root = fileURLToPath(new URL("../.agents/skills/", import.meta.url));
const index = readFileSync(new URL("../SKILLS.md", import.meta.url), "utf8");
const names = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name.startsWith("chesslens-"))
  .map((d) => d.name)
  .sort();
const explicit = "chesslens-ui-regression";
const [command = "list", requested, ...extra] = process.argv.slice(2);
function read(name) {
  return readFileSync(join(root, name, "SKILL.md"), "utf8").replaceAll(
    "\r",
    "",
  );
}
if (command === "show" && names.includes(requested) && !extra.length) {
  console.log(read(requested).trim());
} else if (command === "list" && !requested) {
  console.log(names.join("\n"));
} else if (command === "check" && !requested) {
  const links = [
    ...index.matchAll(/\(\.agents\/skills\/([a-z0-9-]+)\/SKILL\.md\)/g),
  ]
    .map((m) => m[1])
    .sort();
  assert.deepEqual(
    links,
    names,
    "Update SKILLS.md alongside the skill folders",
  );
  assert(names.includes(explicit));
  for (const name of names) {
    const text = read(name);
    const meta = readFileSync(
      join(root, name, "agents/openai.yaml"),
      "utf8",
    ).replaceAll("\r", "");
    assert.match(name, /^chesslens-[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert(
      text.startsWith("---\nname: " + name + "\ndescription: "),
      name + " has mismatched frontmatter",
    );
    assert.match(text, /\ndescription: [^\n]+\n---\n\n# .+\n\n\S/);
    assert(
      meta.includes("$" + name + " "),
      name + " has no matching explicit invocation",
    );
    if (name === explicit)
      assert.match(meta, /^policy:\n  allow_implicit_invocation: false$/m);
  }
  console.log(
    "Validated",
    names.length,
    "skill entries, prompts and manual UI policy",
  );
} else {
  console.error(
    "Use node scripts/skills.mjs list | check | show <name from list>",
  );
  process.exitCode = 1;
}

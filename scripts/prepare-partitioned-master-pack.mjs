// Deterministic, independently replayed normalized source stored in Git.
// Publish the version only after the entire partition graph verifies.
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
  renameSync,
  rmSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { deriveProfileInsights } from "./derive-profile-insights.mjs";
import { verifyPartitionGraph } from "./verify-partitioned-master-pack.mjs";

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const version =
  "8cf3d098d3a9c89d0b4af448de46af428afc030d4db829d03dc8607cce9acb82";
const parts = [
  [1000000, "1dc7a275dbba3d45de5ff46a6925c0a498ccafe6559ade5a965fff7d8f52f9eb"],
  [1000000, "7490c9b8aa074f76ef32a41b1d548d9a292b434590765909afabc1aa0372c192"],
  [1000000, "4ba67154ecd67dbbfc3962c2af65711641585f36efe0feafb1e92d45ec5fc79e"],
  [785384, "bc4f42f05665965c86e6b6f0442604e65bf7d23776ccc121c85fddfc951ef90a"],
];
const dir = "data/masters-pilot/";
const archive = Buffer.concat(
  parts.map(([length, sha], i) => {
    const bytes = readFileSync(
      dir +
        "august-november-2026.v3.json.gz.part-" +
        String(i).padStart(2, "0"),
    );
    if (bytes.length !== length || hash(bytes) !== sha)
      throw Error("Partition source part checksum mismatch");
    return bytes;
  }),
);
if (
  archive.length !== 3785384 ||
  hash(archive) !==
    "1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775"
)
  throw Error("Partition source archive checksum mismatch");
const raw = gunzipSync(archive, { maxOutputLength: 25 * 1024 * 1024 });
if (raw.length !== 22693261)
  throw Error("Partition source decoded size mismatch");
const data = JSON.parse(raw.toString("utf8"));
if (
  data.schemaVersion !== 1 ||
  !data.files ||
  typeof data.files !== "object" ||
  Array.isArray(data.files) ||
  Object.keys(data.files).length !== 357 ||
  data.files["NOTICE.txt"] !==
    readFileSync(dir + "NOTICE-v3.txt", "utf8").replaceAll("\r\n", "\n")
)
  throw Error("Invalid partition source envelope");
const temp = mkdtempSync(join(tmpdir(), "chesslens-partitioned-"));
const published = resolve("public/data/master-packs");
function install(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const source = join(from, entry.name),
      destination = join(to, entry.name);
    if (entry.isDirectory()) install(source, destination);
    else if (entry.isFile()) {
      const bytes = readFileSync(source);
      if (existsSync(destination)) {
        if (!readFileSync(destination).equals(bytes))
          throw Error("Immutable partition conflict");
      } else writeFileSync(destination, bytes, { flag: "wx" });
    } else throw Error("Unexpected partition entry");
  }
}
function writePointer(name, bytes) {
  const pending = join(published, "." + name + "-" + randomUUID());
  writeFileSync(pending, bytes, { flag: "wx" });
  renameSync(pending, join(published, name));
}
try {
  const source = join(temp, "source"),
    stage = join(temp, "stage");
  for (const [path, content] of Object.entries(data.files)) {
    if (
      !(
        path === "index.json" ||
        path === "NOTICE.txt" ||
        /^events\/[a-z0-9-]+\.json$/i.test(path)
      ) ||
      typeof content !== "string"
    )
      throw Error("Unexpected source file");
    const file = join(source, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { flag: "wx" });
  }
  execFileSync(
    process.execPath,
    [
      "scripts/partition-masters-corpus.mjs",
      "--source=" + source,
      "--output=" + stage,
    ],
    { stdio: "inherit" },
  );
  const bytes = readFileSync(join(stage, "candidate.json")),
    pointer = JSON.parse(bytes.toString("utf8"));
  if (pointer.version !== version)
    throw Error(
      "Partition release differs from independently verified version",
    );
  const sourceVersion = join(stage, "versions", version);
  const report = verifyPartitionGraph(pointer, (path) =>
    readFileSync(join(sourceVersion, path)),
  );
  if (report.games !== 10000 || report.players !== 399 || report.shards !== 355)
    throw Error("Partition release count mismatch");
  install(sourceVersion, join(published, "versions", version));
  // Separate immutable companion for the exact corpus version. Never rewrite
  // the previously published game manifest or include profiles in its bootstrap.
  const insights = deriveProfileInsights(data.files, version);
  if (
    insights.version !==
      "f99234a2a50d49f3d084ffb5fa4fd84eb53213d76c2eebe4962fdb843dace029" ||
    insights.metadata.profileCount !== 399 ||
    insights.metadata.associationCount !== 13321 ||
    insights.metadata.unresolvedSideAssociations !== 0
  )
    throw Error("Profile insight integrity mismatch");
  const insightStage = join(temp, "insights");
  for (const [path, content] of insights.output) {
    const file = join(insightStage, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { flag: "wx" });
  }
  install(
    insightStage,
    join(published, "profile-insights", "versions", insights.version),
  );
  writePointer("profile-insights-" + version + ".json", insights.pointer);

  const legacy = readFileSync(join(published, "pilot.json"));
  if (
    JSON.parse(legacy.toString("utf8")).version !==
    "6c5af8d507dbf11049b92d660574072fe35dc459a6556d3deed9091fe6b56b45"
  )
    throw Error("Missing prior Expanded edition");
  writePointer("pilot-v2.json", legacy);
  writePointer("pilot.json", bytes);
  console.log(
    "Verified partitioned Expanded: 10,000 games, 399 GMs; prior versions retained.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}

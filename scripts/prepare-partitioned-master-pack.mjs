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
const v3Version =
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
function materialize(files, source) {
  for (const [path, content] of Object.entries(files)) {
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
}
function readMaterials(source) {
  const files = {};
  for (const name of [
    "NOTICE.txt",
    "index.json",
    ...readdirSync(join(source, "events"))
      .sort()
      .map((n) => "events/" + n),
  ])
    files[name] = readFileSync(join(source, name), "utf8");
  return files;
}
// Verify exact compatibility independently of the merge's duplicate checks.
function assertPreserved(baseFiles, mergedFiles, expectedAnand) {
  const base = JSON.parse(baseFiles["index.json"]),
    merged = JSON.parse(mergedFiles["index.json"]);
  const profiles = new Map(
    merged.players.map((p) => [p.id, JSON.stringify(p)]),
  );
  const games = new Map(merged.games.map((g) => [g.id, g]));
  const parsed = new Map();
  function score(files, g) {
    const key = "events/" + (g.shard || g.event) + ".json";
    const file = files[key];
    if (typeof file !== "string") throw Error("Missing prior score");
    if (!parsed.has(file)) parsed.set(file, JSON.parse(file));
    return parsed.get(file)[g.id];
  }
  const metadata = (g) => {
    const { shard: _shard, players, ...other } = g;
    return JSON.stringify({ ...other, players: [...players].sort() });
  };
  if (
    profiles.size !== base.players.length ||
    base.players.some((p) => profiles.get(p.id) !== JSON.stringify(p)) ||
    games.size !== merged.games.length
  )
    throw Error("Prior roster changed");
  for (const old of base.games) {
    const next = games.get(old.id);
    if (
      !next ||
      metadata(old) !== metadata(next) ||
      score(baseFiles, old) !== score(mergedFiles, next)
    )
      throw Error("Prior score or metadata changed: " + old.id);
  }
  if (
    merged.games.filter((g) => g.players.includes("5000017")).length !==
    expectedAnand
  )
    throw Error("Anand coverage mismatch");
}
function publishEdition(source, stage, files, expected) {
  execFileSync(
    process.execPath,
    [
      "scripts/partition-masters-corpus.mjs",
      "--source=" + source,
      "--output=" + stage,
    ],
    { stdio: "inherit" },
  );
  const bytes = readFileSync(join(stage, "candidate.json"));
  const pointer = JSON.parse(bytes.toString("utf8"));
  if (pointer.version !== expected.version)
    throw Error(
      "Partition release differs from independently verified version",
    );
  const sourceVersion = join(stage, "versions", expected.version);
  const report = verifyPartitionGraph(pointer, (path) =>
    readFileSync(join(sourceVersion, path)),
  );
  if (
    report.games !== expected.games ||
    report.players !== 399 ||
    report.shards !== expected.shards
  )
    throw Error("Partition release count mismatch");
  install(sourceVersion, join(published, "versions", expected.version));
  const insights = deriveProfileInsights(files, expected.version);
  if (
    insights.version !== expected.insightVersion ||
    insights.metadata.profileCount !== 399 ||
    insights.metadata.associationCount !== expected.associations ||
    insights.metadata.unresolvedSideAssociations !== 0
  )
    throw Error("Profile insight integrity mismatch");
  const insightStage = join(stage, "insights");
  for (const [path, content] of insights.output) {
    const file = join(insightStage, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content, { flag: "wx" });
  }
  install(
    insightStage,
    join(published, "profile-insights", "versions", insights.version),
  );
  writePointer(
    "profile-insights-" + expected.version + ".json",
    insights.pointer,
  );
  return bytes;
}
try {
  const source = join(temp, "source");
  materialize(data.files, source);
  const v3 = publishEdition(source, join(temp, "stage-v3"), data.files, {
    version: v3Version,
    games: 10000,
    shards: 355,
    insightVersion:
      "f99234a2a50d49f3d084ffb5fa4fd84eb53213d76c2eebe4962fdb843dace029",
    associations: 13321,
  });
  // V4 is a small pinned delta, not another full copy of the 10,000-game
  // archive in Git. Replay and merge independently before publishing.
  const supplementBytes = readFileSync(dir + "targeted-coverage-v4.json.gz");
  if (
    supplementBytes.length !== 63817 ||
    hash(supplementBytes) !==
      "96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230"
  )
    throw Error("V4 delta archive checksum mismatch");
  const decoded = gunzipSync(supplementBytes, { maxOutputLength: 512 * 1024 });
  if (
    decoded.length !== 333583 ||
    hash(decoded) !==
      "65756eacee61741061b8adadf6d1b82e16fc68d8cadb6ad923e55f40f330cd94"
  )
    throw Error("V4 delta decoded checksum mismatch");
  const delta = JSON.parse(decoded.toString("utf8"));
  if (
    delta.schemaVersion !== 1 ||
    !delta.files ||
    typeof delta.files !== "object" ||
    Array.isArray(delta.files) ||
    Object.keys(delta.files).length !== 44 ||
    delta.files["NOTICE.txt"] !==
      readFileSync(dir + "NOTICE-v4-supplement.txt", "utf8").replaceAll(
        "\r\n",
        "\n",
      )
  )
    throw Error("Invalid V4 delta envelope");
  const supplement = join(temp, "supplement"),
    merged = join(temp, "merged"),
    mergeReport = join(temp, "merge-report.json");
  materialize(delta.files, supplement);
  execFileSync(
    process.execPath,
    [
      "scripts/merge-masters-corpora.mjs",
      "--base=" + source,
      "--supplement=" + supplement,
      "--output=" + merged,
      "--report=" + mergeReport,
      "--partition-staging=true",
    ],
    { stdio: "inherit" },
  );
  const report = JSON.parse(readFileSync(mergeReport, "utf8"));
  if (
    report.baseGames !== 10000 ||
    report.supplementGames !== 142 ||
    report.games !== 10142 ||
    report.players !== 399 ||
    report.profilesWith50Collected !== 101 ||
    report.sourceIdDuplicates !== 0 ||
    report.canonicalDuplicates !== 0 ||
    report.conflicts.length ||
    report.ambiguous.length
  )
    throw Error("Unexpected V4 merge result");
  const mergedFiles = readMaterials(merged);
  assertPreserved(data.files, mergedFiles, 87);
  const v4 = publishEdition(merged, join(temp, "stage-v4"), mergedFiles, {
    version: "b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12",
    games: 10142,
    shards: 396,
    insightVersion:
      "ccb30d280e36a796a3cd1cace3021a375282dd4abcd387b33d69b156ebba6abb",
    associations: 13554,
  });
  // V5 extends the reviewed ten-player cohort with additional licensed
  // candidates, not approved lessons. Preserve V4 and its old coach/pin IDs.
  const editorialBytes = readFileSync(
    dir + "editorial-coverage-v5-supplement.json.gz",
  );
  if (
    editorialBytes.length !== 55962 ||
    hash(editorialBytes) !==
      "b1a0554e36664e5d5ad9f276f50824f7188526550b9bdc5b83683f8aa389811e"
  )
    throw Error("V5 delta archive checksum mismatch");
  const editorialDecoded = gunzipSync(editorialBytes, {
    maxOutputLength: 512 * 1024,
  });
  if (
    editorialDecoded.length !== 294022 ||
    hash(editorialDecoded) !==
      "280421d3e8b928511b264d0233862cad38e878bd8c656f70596a8a5fd136f932"
  )
    throw Error("V5 delta decoded checksum mismatch");
  const editorialDelta = JSON.parse(editorialDecoded.toString("utf8"));
  if (
    editorialDelta.schemaVersion !== 1 ||
    !editorialDelta.files ||
    typeof editorialDelta.files !== "object" ||
    Array.isArray(editorialDelta.files) ||
    Object.keys(editorialDelta.files).length !== 38 ||
    editorialDelta.files["NOTICE.txt"] !==
      readFileSync(dir + "NOTICE-v5-supplement.txt", "utf8").replaceAll(
        "\r\n",
        "\n",
      )
  )
    throw Error("Invalid V5 delta envelope");
  const editorialSupplement = join(temp, "editorial-supplement");
  const editorialMerged = join(temp, "editorial-merged");
  const editorialReportPath = join(temp, "editorial-merge-report.json");
  materialize(editorialDelta.files, editorialSupplement);
  execFileSync(
    process.execPath,
    [
      "scripts/merge-masters-corpora.mjs",
      "--base=" + merged,
      "--supplement=" + editorialSupplement,
      "--output=" + editorialMerged,
      "--report=" + editorialReportPath,
      "--partition-staging=true",
    ],
    { stdio: "inherit" },
  );
  const editorialReport = JSON.parse(readFileSync(editorialReportPath, "utf8"));
  if (
    editorialReport.baseGames !== 10142 ||
    editorialReport.supplementGames !== 126 ||
    editorialReport.games !== 10268 ||
    editorialReport.players !== 399 ||
    editorialReport.profilesWith50Collected !== 103 ||
    editorialReport.profilesWith100Collected !== 13 ||
    editorialReport.sourceIdDuplicates !== 0 ||
    editorialReport.canonicalDuplicates !== 0 ||
    editorialReport.conflicts.length ||
    editorialReport.ambiguous.length
  )
    throw Error("Unexpected V5 merge result");
  const editorialFiles = readMaterials(editorialMerged);
  assertPreserved(mergedFiles, editorialFiles, 90);
  // Check all supplement scores, preserving exact PGN bytes and index entries.
  // Supplement profiles are a subset of the 399-player roster, so compare
  // records by ID rather than expecting that same roster size.
  const newIndex = JSON.parse(editorialFiles["index.json"]);
  const expectedNew = JSON.parse(editorialDelta.files["index.json"]);
  const newGames = new Map(newIndex.games.map((g) => [g.id, g]));
  const newProfiles = new Map(
    newIndex.players.map((p) => [p.id, JSON.stringify(p)]),
  );
  if (
    expectedNew.players.some((p) => newProfiles.get(p.id) !== JSON.stringify(p))
  )
    throw Error("V5 supplement roster changed");
  function scoreFor(files, g) {
    return JSON.parse(files["events/" + (g.shard || g.event) + ".json"])[g.id];
  }
  function metaFor(g) {
    const { shard: _shard, players, ...other } = g;
    return JSON.stringify({ ...other, players: [...players].sort() });
  }
  for (const prior of expectedNew.games) {
    const publishedGame = newGames.get(prior.id);
    if (
      !publishedGame ||
      metaFor(prior) !== metaFor(publishedGame) ||
      scoreFor(editorialDelta.files, prior) !==
        scoreFor(editorialFiles, publishedGame)
    )
      throw Error("V5 supplement score changed: " + prior.id);
  }
  const v5 = publishEdition(
    editorialMerged,
    join(temp, "stage-v5"),
    editorialFiles,
    {
      version:
        "6c3e4a36b1eda7ebababeb1afb3c23a921e3992bfdae1830ecf1c9386b477514",
      games: 10268,
      shards: 431,
      insightVersion:
        "9b61780ac3cc4eade04dc61d6abe8f1d167fc2ed7f895c5a54bbc02ea2464b7a",
      associations: 13776,
    },
  );
  const legacy = readFileSync(join(published, "pilot.json"));
  if (
    JSON.parse(legacy.toString("utf8")).version !==
    "6c5af8d507dbf11049b92d660574072fe35dc459a6556d3deed9091fe6b56b45"
  )
    throw Error("Missing prior Expanded edition");
  writePointer("pilot-v2.json", legacy);
  writePointer("pilot-v3.json", v3);
  writePointer("pilot-v4.json", v4);
  writePointer("pilot.json", v5);
  console.log(
    "Verified partitioned Expanded: 10,268 games, 399 GMs; prior versions retained.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}

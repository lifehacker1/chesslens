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
  // V6 closes the reviewed reserve gaps. It contains candidate games,
  // not certified highlights or a validated named sparring policy.
  const reserveBytes = readFileSync(
    dir + "reserve-coverage-v6-supplement.json.gz",
  );
  if (
    reserveBytes.length !== 201635 ||
    hash(reserveBytes) !==
      "11801d5ca4017cf42171b132665896cdf51a2166d85a9a75656c9cdba0c0835b"
  )
    throw Error("V6 delta archive checksum mismatch");
  const reserveDecoded = gunzipSync(reserveBytes, {
    maxOutputLength: 2 * 1024 * 1024,
  });
  if (
    reserveDecoded.length !== 1057847 ||
    hash(reserveDecoded) !==
      "4addcc696e84f67a86344f74f9fff0c5554c0965a675ba13202722da94da8b4c"
  )
    throw Error("V6 delta decoded checksum mismatch");
  const reserveDelta = JSON.parse(reserveDecoded.toString("utf8"));
  if (
    reserveDelta.schemaVersion !== 1 ||
    !reserveDelta.files ||
    typeof reserveDelta.files !== "object" ||
    Array.isArray(reserveDelta.files) ||
    Object.keys(reserveDelta.files).length !== 92 ||
    reserveDelta.files["NOTICE.txt"] !==
      readFileSync(dir + "NOTICE-v6-supplement.txt", "utf8").replaceAll(
        "\r\n",
        "\n",
      )
  )
    throw Error("Invalid V6 delta envelope");
  const reserveSource = join(temp, "reserve-supplement");
  const reserveMerged = join(temp, "reserve-merged");
  const reserveReportPath = join(temp, "reserve-merge-report.json");
  materialize(reserveDelta.files, reserveSource);
  execFileSync(
    process.execPath,
    [
      "scripts/merge-masters-corpora.mjs",
      "--base=" + editorialMerged,
      "--supplement=" + reserveSource,
      "--output=" + reserveMerged,
      "--report=" + reserveReportPath,
      "--partition-staging=true",
    ],
    { stdio: "inherit" },
  );
  const reserveReport = JSON.parse(readFileSync(reserveReportPath, "utf8"));
  if (
    reserveReport.baseGames !== 10268 ||
    reserveReport.supplementGames !== 461 ||
    reserveReport.games !== 10729 ||
    reserveReport.players !== 399 ||
    reserveReport.profilesWith50Collected !== 103 ||
    reserveReport.profilesWith100Collected !== 13 ||
    reserveReport.sourceIdDuplicates !== 0 ||
    reserveReport.canonicalDuplicates !== 0 ||
    reserveReport.conflicts.length ||
    reserveReport.ambiguous.length
  )
    throw Error("Unexpected V6 merge result");
  const reserveFiles = readMaterials(reserveMerged);
  assertPreserved(editorialFiles, reserveFiles, 90);
  const reserveIndex = JSON.parse(reserveFiles["index.json"]);
  const reserveAdded = JSON.parse(reserveDelta.files["index.json"]);
  const reserveGames = new Map(reserveIndex.games.map((g) => [g.id, g]));
  const reserveProfiles = new Map(
    reserveIndex.players.map((p) => [p.id, JSON.stringify(p)]),
  );
  if (
    reserveAdded.players.some(
      (p) => reserveProfiles.get(p.id) !== JSON.stringify(p),
    )
  )
    throw Error("V6 supplement roster changed");
  for (const prior of reserveAdded.games) {
    const publishedGame = reserveGames.get(prior.id);
    if (
      !publishedGame ||
      metaFor(prior) !== metaFor(publishedGame) ||
      scoreFor(reserveDelta.files, prior) !==
        scoreFor(reserveFiles, publishedGame)
    )
      throw Error("V6 supplement score changed: " + prior.id);
  }
  function playerCounts(index) {
    const counts = new Map();
    for (const game of index.games)
      for (const id of game.players) counts.set(id, (counts.get(id) || 0) + 1);
    return counts;
  }
  const beforeCounts = playerCounts(newIndex),
    afterCounts = playerCounts(reserveIndex);
  const targets = [
    ["46616543", 74, 75],
    ["13413937", 50, 75],
    ["14187086", 50, 75],
    ["26017962", 50, 75],
    ["4160258", 50, 75],
    ["13402960", 50, 75],
    ["404853", 50, 75],
    ["14618583", 50, 75],
    ["14117908", 50, 75],
    ["6300545", 50, 75],
    ["911925", 50, 75],
    ["448869", 50, 75],
    ["5058422", 50, 75],
    ["2921642", 50, 75],
    ["2911086", 50, 75],
    ["1506102", 50, 75],
    ["8632200", 50, 75],
    ["35042025", 50, 76],
    ["34254854", 50, 75],
    ["3802272", 50, 75],
  ];
  if (
    [...afterCounts.values()].filter((n) => n >= 75).length !== 59 ||
    targets.some(
      ([id, before, after]) =>
        beforeCounts.get(id) !== before || afterCounts.get(id) !== after,
    )
  )
    throw Error("V6 reserve coverage mismatch");
  const v6 = publishEdition(
    reserveMerged,
    join(temp, "stage-v6"),
    reserveFiles,
    {
      version:
        "ef4be555d40725b1a64dbb9ed4a2dc3bbd2a5c92cbe287ae92704d96d25e58b0",
      games: 10729,
      shards: 497,
      insightVersion:
        "573174ff4e5eaaf58b5e27d7b852a262ebf2ac4f6bb534480b3fa2aaae20a9f1",
      associations: 14442,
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
  writePointer("pilot-v5.json", v5);
  writePointer("pilot.json", v6);
  console.log(
    "Verified partitioned Expanded: 10,729 games, 399 GMs; prior versions retained.",
  );
} finally {
  rmSync(temp, { recursive: true, force: true });
}

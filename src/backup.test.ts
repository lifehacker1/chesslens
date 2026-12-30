import { expect, it } from "vitest";
import { parseBackup } from "./backup";
import { defaultOptions } from "./engine";
const review = {
  version: 1,
  pgn: "1. e4 e5 *",
  ply: 1,
  flipped: false,
  view: "review",
  source: "pgn",
  options: defaultOptions,
  evaluations: { 0: { cp: 0, depth: 12, best: "e2e4" } },
  running: false,
  updatedAt: 1,
  branch: null,
  branchMove: null,
  branchCaptures: null,
  betterMovesOpen: false,
};
const data = () => ({
  format: "chesslens-backup",
  version: 1,
  createdAt: "2026-10-31",
  games: [{ id: "untrusted-id", name: "Game", session: review }],
  current: review,
  analyses: [review],
  learning: { version: 1, puzzles: [], completed: [] },
  collections: [],
  preferences: {},
});
it("validates full backups and recalculates game identities", () => {
  const preferences = {
    "chesslens-study-minutes": "3",
    "chesslens-replay-speed-v1": JSON.stringify("1.5"),
    "chesslens-game-facets": JSON.stringify({ Source: "ChessLens" }),
  };
  const backup = parseBackup(JSON.stringify({ ...data(), preferences }));
  expect(backup.preferences).toEqual(preferences);
  expect(backup.games[0].id).not.toBe("untrusted-id");
  expect(backup.current?.ply).toBe(1);
  expect(backup.analyses[0].evaluations[0].depth).toBe(12);
});
it("rejects invalid or unbounded autoplay speeds", () => {
  for (const speed of ["0", "NaN", 3, "40"])
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...data(),
          preferences: { "chesslens-replay-speed-v1": JSON.stringify(speed) },
        }),
      ),
    ).toThrow();
});
it("rejects future formats and malformed analysis before writes", () => {
  expect(() => parseBackup("{bad")).toThrow();
  expect(() => parseBackup(JSON.stringify({ ...data(), version: 2 }))).toThrow(
    "unsupported",
  );
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        games: [
          {
            name: "Bad",
            session: { ...review, evaluations: { 0: { cp: "bad" } } },
          },
        ],
      }),
    ),
  ).toThrow("corrupt analysis");
});
it("rejects unsafe engines, unknown preferences and invalid practice records", () => {
  expect(() =>
    parseBackup(
      JSON.stringify({ ...data(), preferences: { "other-app": "123" } }),
    ),
  ).toThrow();
  expect(() =>
    parseBackup(
      JSON.stringify({ ...data(), preferences: { "chesslens-touch": "null" } }),
    ),
  ).toThrow();
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        analyses: [
          {
            ...review,
            options: {
              ...defaultOptions,
              engine: {
                id: "external",
                name: "External",
                url: "https://bad.example/engine.js",
              },
            },
          },
        ],
      }),
    ),
  ).toThrow();
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        learning: { version: 1, puzzles: [{}], completed: [] },
      }),
    ),
  ).toThrow();
});
it("accepts earlier collection exports and pauses restored jobs", () => {
  const c = {
    version: 1,
    id: "alice",
    username: "alice",
    archives: ["https://api.chess.com/pub/player/alice/games/2026/10"],
    finished: [],
    state: "downloading",
    analysis: "running",
    skipped: 0,
  };
  const backup = parseBackup(
    JSON.stringify({ version: 1, collection: c, games: data().games }),
  );
  expect(backup.collections[0].state).toBe("paused");
  expect(backup.collections[0].analysis).toBe("paused");
  expect(() =>
    parseBackup(
      JSON.stringify({
        version: 1,
        collection: { ...c, archives: ["https://bad.example/2026/10"] },
        games: [],
      }),
    ),
  ).toThrow();
});

it("accepts disabled automatic sync in preferences without coercing it", () => {
  const backup = parseBackup(
    JSON.stringify({
      ...data(),
      preferences: {
        "chesslens-auto-sync-v1": "false",
        "chesslens-app-appearance-v1": JSON.stringify({
          theme: "obsidian-jade",
          solid: false,
        }),
      },
    }),
  );
  expect(backup.preferences["chesslens-auto-sync-v1"]).toBe("false");
  expect(
    JSON.parse(backup.preferences["chesslens-app-appearance-v1"]).theme,
  ).toBe("obsidian-jade");
});

it("preserves current practice progress when restoring an older matching puzzle", async () => {
  const { mergeLearningData } = await import("./learningStorage");
  const puzzle = {
    id: "p",
    fen: "",
    pgn: "",
    ply: 1,
    title: "Practice",
    before: { cp: 0, depth: 12, best: "e2e4" },
    attempts: 4,
    streak: 2,
    due: 500,
  };
  const current = {
    version: 1 as const,
    puzzles: [puzzle],
    completed: ["opposition"],
  };
  const incoming = {
    version: 1 as const,
    puzzles: [
      { ...puzzle, attempts: 1, due: 10 },
      { ...puzzle, id: "new" },
    ],
    completed: ["passed"],
  };
  const merged = mergeLearningData(current, incoming);
  expect(merged.puzzles).toHaveLength(2);
  expect(merged.puzzles.find((p) => p.id === "p")).toEqual(puzzle);
  expect(merged.completed).toEqual(["opposition", "passed"]);
});
it("backup validates and preserves zero cache retention", () => {
  const backup = {
    ...data(),
    preferences: { "chesslens-cache-retention-v1": "0" },
  };
  expect(
    parseBackup(JSON.stringify(backup)).preferences[
      "chesslens-cache-retention-v1"
    ],
  ).toBe("0");
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...backup,
        preferences: { "chesslens-cache-retention-v1": "-1" },
      }),
    ),
  ).toThrow();
});

it("restores profile player selection and rejects corrupt selections", () => {
  const key = "chesslens-review-profile-selection";
  const value = JSON.stringify({ white: "Alice", black: "Bob", side: "b" });
  expect(
    parseBackup(JSON.stringify({ ...data(), preferences: { [key]: value } }))
      .preferences[key],
  ).toBe(value);
  for (const selection of [
    null,
    { white: "Alice", black: "Bob", side: "other" },
    { white: 4, black: "Bob", side: "b" },
  ])
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...data(),
          preferences: { [key]: JSON.stringify(selection) },
        }),
      ),
    ).toThrow();
});

it("backs up play sessions while accepting older backups without them", async () => {
  const { newPlaySession, advancePlay } = await import("./playStorage");
  const play = advancePlay(newPlaySession(), "e2e4");
  expect(parseBackup(JSON.stringify(data())).playSessions).toEqual([]);
  const backup = { ...data(), playSessions: [play] };
  expect(parseBackup(JSON.stringify(backup)).playSessions[0].moves).toEqual([
    "e2e4",
  ]);
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...backup,
        playSessions: [{ ...play, moves: ["e2e5"] }],
      }),
    ),
  ).toThrow();
  expect(() =>
    parseBackup(JSON.stringify({ ...backup, playSessions: [play, play] })),
  ).toThrow();

  const practice = newPlaySession(
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    "b",
    undefined,
    undefined,
    undefined,
    "casual",
    {
      sessionType: "position-practice",
      priorMoves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4"],
      practiceSource: {
        kind: "opening",
        label: "Italian Game · after 3. Bc4",
        openingId: "italian-c54",
        mode: "study",
        ply: 5,
      },
    },
  );
  const parsedPractice = parseBackup(
    JSON.stringify({
      ...data(),
      games: [
        {
          id: "p1",
          name: "Position practice · Italian Game · after 3. Bc4",
          session: {
            ...review,
            sessionType: "position-practice",
            practiceSourceLabel: "Italian Game · after 3. Bc4",
          },
        },
      ],
      playSessions: [practice],
    }),
  );
  expect(parsedPractice.playSessions[0].practiceSource).toEqual(
    practice.practiceSource,
  );
  expect(parsedPractice.games[0].session.sessionType).toBe("position-practice");
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        games: [
          {
            id: "bad-type",
            name: "Bad",
            session: { ...review, sessionType: "invalid" },
          },
        ],
      }),
    ),
  ).toThrow("unsupported or corrupt review");
});

it("validates scorecard attempts and keeps pre-scorecard backups compatible", () => {
  expect(parseBackup(JSON.stringify(data())).scorecardAttempts).toEqual([]);
  const scorecardAttempts = [
    {
      positionId: "rook-v1:before-1",
      startedAt: 1000,
      deadlineAt: 31000,
      result: { kind: "move", uci: "a1a8", elapsedMs: 1234 },
    },
  ];
  const parsed = parseBackup(JSON.stringify({ ...data(), scorecardAttempts }));
  expect(parsed.scorecardAttempts).toEqual(scorecardAttempts);
  expect(parseBackup(JSON.stringify(parsed)).scorecardAttempts).toEqual(
    scorecardAttempts,
  );
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        scorecardAttempts: [scorecardAttempts[0], scorecardAttempts[0]],
      }),
    ),
  ).toThrow("scorecard");
  expect(() =>
    parseBackup(JSON.stringify({ ...data(), scorecardAttempts: null })),
  ).toThrow("scorecard");
});

it("validates the optional Rounded Classic design without changing independent preferences", () => {
  const board = {
    theme: "blue",
    badges: true,
    pieceFinish: "flat",
    pieceDesign: "rounded-classic",
  };
  const parse = (pieceDesign?: string) =>
    parseBackup(
      JSON.stringify({
        ...data(),
        preferences: {
          "chesslens-board": JSON.stringify({ ...board, pieceDesign }),
        },
      }),
    );
  expect(
    JSON.parse(parse(board.pieceDesign).preferences["chesslens-board"]),
  ).toEqual(board);
  expect(JSON.parse(parse().preferences["chesslens-board"])).not.toHaveProperty(
    "pieceDesign",
  );
  expect(() => parse("toString")).toThrow("invalid board preferences");
});

it("round trips coach history without changing endgame progress or requiring it in old backups", () => {
  const old = parseBackup(JSON.stringify(data()));
  expect(old.coachCompletions).toEqual([]);
  const coachCompletions = [
    {
      id: "12345678-1234-4234-8234-123456789abc",
      pointId: "master-v1:anand-nie-blitz-2026:42",
      completedAt: 1234,
      outcome: "assisted",
    },
  ];
  const parsed = parseBackup(JSON.stringify({ ...data(), coachCompletions }));
  expect(parsed.coachCompletions).toEqual(coachCompletions);
  expect(parsed.learning.completed).toEqual(old.learning.completed);
  expect(parseBackup(JSON.stringify(parsed)).coachCompletions).toEqual(
    coachCompletions,
  );
  for (const invalid of [null, [coachCompletions[0], coachCompletions[0]]])
    expect(() =>
      parseBackup(JSON.stringify({ ...data(), coachCompletions: invalid })),
    ).toThrow("coach completion");
});

it("reads legacy backups without coordinates and validates new coordinate records", () => {
  expect(parseBackup(JSON.stringify(data())).coordinates).toBeUndefined();
  const coordinates = {
    version: 1,
    history: [],
    best: { "Find/White/Edges/30s": 12 },
  };
  expect(
    parseBackup(JSON.stringify({ ...data(), coordinates })).coordinates,
  ).toEqual(coordinates);
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        coordinates: { ...coordinates, version: 2 },
      }),
    ),
  ).toThrow(/coordinate/);
});

it("retains optional guided Anand lesson return through existing backup format", async () => {
  const { newPlaySession } = await import("./playStorage");
  const practice = newPlaySession(
    undefined,
    "b",
    undefined,
    undefined,
    undefined,
    "casual",
    {
      sessionType: "position-practice",
      practiceSource: {
        kind: "master-game",
        label: "Anand recorded decision",
        gameId: "aronian-anand-wijk-2013",
        pointIdx: 1,
        origin: "home",
        coachPath: "anand-v1",
      },
    },
  );
  const parsed = parseBackup(
    JSON.stringify({ ...data(), playSessions: [practice] }),
  );
  expect(parsed.playSessions[0].practiceSource).toEqual(
    practice.practiceSource,
  );
});

it("accepts classical clock backups alongside legacy sessions without coercing either", async () => {
  const { newPlaySession, pausePlayClocks, advancePlay } =
    await import("./playStorage");
  const first = newPlaySession(undefined, "w", undefined, 3_600_000, 30_000);
  const t = first.clock!.startedAt!;
  const classical = pausePlayClocks(
    advancePlay(first, "e2e4", t + 1000),
    t + 2000,
  );
  const old = newPlaySession(undefined, "w", undefined, 300_000);
  const input = { ...data(), playSessions: [old, classical] };
  expect(parseBackup(JSON.stringify(input)).playSessions).toEqual([
    old,
    classical,
  ]);
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...input,
        playSessions: [
          old,
          { ...classical, clock: { ...classical.clock!, incrementMs: 29_999 } },
        ],
      }),
    ),
  ).toThrow("Invalid play clock");
  expect(
    parseBackup(JSON.stringify({ ...data(), playSessions: [old] }))
      .playSessions,
  ).toEqual([old]);
});

it("round-trips separated old and promotion tactic progress without accepting invalid IDs", () => {
  const preferences = {
    "chesslens-advanced-tactics-v1": JSON.stringify(["opera-queen-brilliancy"]),
    "chesslens-promotion-tactics-v1": JSON.stringify([
      "knight-promotion-mate",
      "rook-promotion-mate",
    ]),
  };
  expect(
    parseBackup(JSON.stringify({ ...data(), preferences })).preferences,
  ).toEqual(preferences);
  expect(
    parseBackup(
      JSON.stringify({
        ...data(),
        preferences: {
          "chesslens-advanced-tactics-v1":
            preferences["chesslens-advanced-tactics-v1"],
        },
      }),
    ).preferences,
  ).toEqual({
    "chesslens-advanced-tactics-v1":
      preferences["chesslens-advanced-tactics-v1"],
  });
  for (const [key, value] of [
    ["chesslens-advanced-tactics-v1", ["knight-promotion-mate"]],
    ["chesslens-promotion-tactics-v1", ["opera-queen-brilliancy"]],
    [
      "chesslens-promotion-tactics-v1",
      ["knight-promotion-mate", "knight-promotion-mate"],
    ],
    ["chesslens-promotion-tactics-v1", "knight-promotion-mate"],
  ]) {
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...data(),
          preferences: { [key as string]: JSON.stringify(value) },
        }),
      ),
    ).toThrow("invalid tactic progress");
  }
});

it("validates bounded championship rehearsal preferences without accepting forged moves", () => {
  const key = "chesslens-championship-rehearsal-v1";
  const record = {
    "havana-1921-game-10-v1": {
      active: {
        duration: 90000,
        startedAt: null,
        answers: [
          {
            checkpointId: "the-pawn-break",
            startedAt: 100,
            elapsedMs: 5000,
            uci: "c7c6",
          },
        ],
      },
      last: null,
    },
  };
  const raw = JSON.stringify(record);
  expect(
    parseBackup(JSON.stringify({ ...data(), preferences: { [key]: raw } }))
      .preferences[key],
  ).toBe(raw);
  record["havana-1921-game-10-v1"].active.answers[0].uci = "a1a8";
  expect(() =>
    parseBackup(
      JSON.stringify({
        ...data(),
        preferences: { [key]: JSON.stringify(record) },
      }),
    ),
  ).toThrow(/invalid rehearsal progress/);
});

import { describe, it, expect, vi, afterEach } from "vitest";
import { Chess } from "chess.js";
import { classify, accuracy, isCriticalGrade, type Evaluation } from "./game";
import {
  expectedPoints,
  expectedPointLoss,
  classifyExpectedLoss,
} from "./review";
import { readBoardPreferences } from "./BoardAppearance";
const e = (cp: number, best = "e2e4"): Evaluation => ({ cp, best, depth: 12 });
afterEach(() => vi.unstubAllGlobals());
describe("expected-points review", () => {
  it("uses the published category boundaries and normalizes to each player", () => {
    for (const [value, label] of [
      [0, "Excellent"],
      [0.02, "Excellent"],
      [0.05, "Good"],
      [0.1, "Inaccuracy"],
      [0.2, "Mistake"],
      [0.201, "Blunder"],
    ] as const)
      expect(classifyExpectedLoss(value)).toBe(label);
    expect(expectedPoints(e(0))).toBe(0.5);
    expect(expectedPointLoss(e(100), e(0), true)).toBeCloseTo(
      expectedPointLoss(e(-100), e(0), false),
    );
  });
  it("makes the same centipawn swing less costly in an already winning position", () => {
    expect(classify(e(1000), e(900), "d2d4", true)).toBe("Excellent");
    expect(classify(e(100), e(0), "d2d4", true)).toBe("Inaccuracy");
  });
  it("keeps exact best moves at 100% and leaves unanalysed summaries empty", () => {
    expect(classify(e(0), e(-300), "e2e4", true)).toBe("Best");
    expect(accuracy([])).toBeNull();
    expect(accuracy([0])).toBe(100);
    expect(accuracy([0.2])).toBe(30);
  });
  it("recognizes a verified sound non-pawn sacrifice from the actual engine line", () => {
    const board = new Chess("4k3/8/8/4p3/8/8/3R4/4K3 w - - 0 1");
    const move = board.move("Rd4");
    const before = {
      ...e(100, "d2d4"),
      pv: ["d2d4", "e5d4"],
      lines: [{ ...e(100, "d2d4"), pv: ["d2d4", "e5d4"] }, e(0, "d2d3")],
    };
    expect(classify(before, e(80), "d2d4", true, { move })).toBe("Brilliant");
    expect(
      classify({ ...before, pv: [], lines: [] }, e(80), "d2d4", true, { move }),
    ).not.toBe("Brilliant");
  });
  it("requires a clear second-choice gap for Great, not just a routine best move", () => {
    const move = new Chess().move("e4");
    expect(
      classify(
        { ...e(100), lines: [e(100), e(-250, "d2d4")] },
        e(100),
        "e2e4",
        true,
        { move },
      ),
    ).toBe("Great");
    expect(
      classify(
        { ...e(100), lines: [e(100), e(90, "d2d4")] },
        e(100),
        "e2e4",
        true,
        { move },
      ),
    ).toBe("Best");
  });
  it("only calls a Miss when a new winning chance was created by the opponent", () => {
    const move = new Chess().move("e4");
    expect(
      classify(e(400, "d2d4"), e(0), "e2e4", true, { move, previous: e(0) }),
    ).toBe("Miss");
    expect(
      classify(e(400, "d2d4"), e(0), "e2e4", true, { move, previous: e(400) }),
    ).toBe("Blunder");
    expect(isCriticalGrade("Miss")).toBe(true);
  });
  it("uses mate direction rather than a finite pawn score for expected outcome", () => {
    expect(expectedPoints({ ...e(10000), mate: 3 })).toBe(1);
    expect(expectedPoints({ ...e(-10000), mate: -2 })).toBe(0);
  });
});
describe("saved board preferences", () => {
  it("defaults to classic green with badges enabled and rejects unknown theme IDs", () => {
    vi.stubGlobal("localStorage", { getItem: () => '{"theme":"unknown"}' });
    expect(readBoardPreferences()).toEqual({
      theme: "classic",
      badges: true,
      pieceFinish: "sculpted",
      pieceDesign: "chesslens",
    });
  });
  it("restores known themes and the badge preference", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => '{"theme":"walnut","badges":false,"pieceFinish":"flat"}',
    });
    expect(readBoardPreferences()).toEqual({
      theme: "walnut",
      badges: false,
      pieceFinish: "flat",
      pieceDesign: "chesslens",
    });
  });
});

it("discounts a forced recapture and rejects stale or losing sacrifice evidence", () => {
  const move = new Chess("4k3/8/8/4q3/8/2P5/3R4/7K w - - 0 1").move("Rd4");
  const best = { ...e(60, "d2d4"), pv: ["d2d4", "e5d4", "c3d4"] };
  expect(classify(best, e(50), "d2d4", true, { move })).toBe("Best");
  const offer = { ...best, pv: ["d2d4", "e5d4"] };
  expect(classify(offer, e(-310), "d2d4", true, { move })).toBe("Best");
  expect(
    classify(
      { ...best, pv: [], lines: [{ ...offer, depth: 8 }] },
      e(50),
      "d2d4",
      true,
      { move },
    ),
  ).toBe("Best");
  expect(
    classify(
      { ...best, pv: [] },
      { ...e(50, "e5d4"), pv: ["e5d4"] },
      "d2d4",
      true,
      { move },
    ),
  ).toBe("Brilliant");
});

it("distinguishes a missed defensive save from a decisive reversal for both colours", () => {
  const board = new Chess();
  for (const move of [board.move("e4"), board.move("e5")]) {
    const white = move.color === "w",
      sign = white ? 1 : -1;
    const previous = e(-400 * sign),
      lost = e(-400 * sign),
      equal = e(0, white ? "d2d4" : "d7d5");
    expect(classify(equal, lost, move.lan, white, { move, previous })).toBe(
      "Miss",
    );
    expect(
      classify({ ...equal, cp: 400 * sign }, lost, move.lan, white, {
        move,
        previous: e(0),
      }),
    ).toBe("Blunder");
    expect(
      classify(equal, lost, move.lan, white, {
        move,
        previous: { ...previous, depth: 3 },
      }),
    ).toBe("Blunder");
  }
});

describe("Review v4 GM brilliancy detection", () => {
  it("recognizes a declined quiet queen sacrifice when taking loses to mate", () => {
    // 1. Qh6!! leaves the queen en prise to ...gxh6 (2. Nxh6#), so engine PV declines with ...Qf6
    const board = new Chess("3q1rk1/pp3ppp/8/5N2/3B4/b6Q/PP3PPP/6K1 w - - 0 1");
    const move = board.move("Qh6");
    const before: Evaluation = {
      cp: 520,
      best: "h3h6",
      depth: 14,
      pv: ["h3h6", "d8f6", "d4f6"],
      lines: [
        { cp: 520, best: "h3h6", depth: 14, pv: ["h3h6", "d8f6", "d4f6"] },
        { cp: -20, best: "h3d3", depth: 14, pv: ["h3d3", "d8d3"] },
      ],
    };
    const after: Evaluation = {
      cp: 520,
      best: "d8f6",
      depth: 14,
      pv: ["d8f6", "d4f6"],
    };
    expect(classify(before, after, "h3h6", true, { move })).toBe("Brilliant");
  });

  it("recognizes a cross-board sacrifice leaving another friendly piece en prise", () => {
    const nonCheck = new Chess("6k1/3b1ppp/8/8/R7/8/5PPP/4R1K1 w - - 0 1");
    const quietCounter = nonCheck.move("Re7");
    const before: Evaluation = {
      cp: 160,
      best: "e1e7",
      depth: 12,
      pv: ["e1e7", "d7a4", "e7a7"],
      lines: [
        { cp: 160, best: "e1e7", depth: 12, pv: ["e1e7", "d7a4", "e7a7"] },
        { cp: 0, best: "a4a1", depth: 12, pv: ["a4a1"] },
      ],
    };
    expect(
      classify(before, e(150, "d7a4"), "e1e7", true, { move: quietCounter }),
    ).toBe("Brilliant");
  });

  it("requires evidence that a declined capture fails", () => {
    const move = new Chess("4k3/8/8/4p3/8/8/3R4/4K3 w - - 0 1").move("Rd4");
    const before = { ...e(60, "d2d4"), pv: ["d2d4", "e8f8"] };
    expect(classify(before, e(45, "e8f8"), "d2d4", true, { move })).toBe(
      "Best",
    );
  });
  it("does not mislabel routine defended piece development as Brilliant", () => {
    // Developing Nf3 where Bg4 could trade Bxc3/Bxf3 and gxf3 recaptures equally
    const board = new Chess(
      "rn1qkbnr/ppp2ppp/3p4/4p3/4P1b1/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1",
    );
    const move = board.move("Be2");
    const before: Evaluation = {
      cp: 40,
      best: "f1e2",
      depth: 12,
      pv: ["f1e2", "g4f3", "e2f3"],
      lines: [
        { cp: 40, best: "f1e2", depth: 12, pv: ["f1e2", "g4f3", "e2f3"] },
        { cp: 25, best: "d2d3", depth: 12, pv: ["d2d3"] },
      ],
    };
    expect(classify(before, e(40, "g4f3"), "f1e2", true, { move })).toBe(
      "Best",
    );
  });
});

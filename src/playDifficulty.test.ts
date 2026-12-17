import { describe, expect, it } from "vitest";
import { defaultOptions } from "./engine";
import type { Evaluation } from "./game";
import { chooseOpponentMove, opponentSearchOptions } from "./playDifficulty";
import { newPlaySession, validatePlay } from "./playStorage";
import { DEFAULT_POSITION } from "chess.js";

describe("difficulty during play", () => {
  const options = { ...defaultOptions, multiPV: 1 };
  const legal = (move: string) =>
    ["e2e4", "d2d4", "a2a3", "b2b3"].includes(move);
  const evaluation: Evaluation = {
    best: "e2e4",
    cp: 100,
    depth: 4,
    lines: [
      { best: "d2d4", cp: 60, depth: 4 },
      { best: "a2a3", cp: -210, depth: 4 },
      { best: "b2b3", cp: -200, mate: -1, depth: 4 },
      { best: "z2z4", cp: -300, depth: 4 },
    ],
  };

  it("selects materially different but legal candidates for Casual and Club", () => {
    const casual = { options, strengthId: "casual" as const };
    const club = { options, strengthId: "club" as const };
    expect(opponentSearchOptions(casual).multiPV).toBe(8);
    expect(opponentSearchOptions(club).multiPV).toBe(4);
    expect(chooseOpponentMove(casual, "w", evaluation, legal)).toBe("a2a3");
    expect(chooseOpponentMove(club, "w", evaluation, legal)).toBe("d2d4");
    const black = {
      ...evaluation,
      cp: -100,
      lines: evaluation.lines?.map((l) => ({ ...l, cp: -l.cp })),
    };
    expect(chooseOpponentMove(casual, "b", black, legal)).toBe("a2a3");
  });

  it("preserves best moves for legacy sessions, strongest levels, mates and single-candidate engines", () => {
    const casual = { options, strengthId: "casual" as const };
    for (const strengthId of [undefined, "master", "max"] as const) {
      expect(opponentSearchOptions({ options, strengthId })).toBe(options);
      expect(
        chooseOpponentMove({ options, strengthId }, "w", evaluation, legal),
      ).toBe("e2e4");
    }
    expect(
      chooseOpponentMove(casual, "w", { ...evaluation, mate: 1 }, legal),
    ).toBe("e2e4");
    expect(
      chooseOpponentMove(casual, "w", { ...evaluation, lines: [] }, legal),
    ).toBe("e2e4");
  });

  it("keeps the selected difficulty after saving and does not migrate existing games", () => {
    const saved = newPlaySession(
      DEFAULT_POSITION,
      "w",
      undefined,
      undefined,
      undefined,
      "casual",
    );
    expect(validatePlay(saved).strengthId).toBe("casual");
    expect(
      validatePlay({ ...saved, strengthId: undefined }).strengthId,
    ).toBeUndefined();
    expect(() => validatePlay({ ...saved, strengthId: "club" })).toThrow(
      "Invalid play difficulty",
    );
  });
});

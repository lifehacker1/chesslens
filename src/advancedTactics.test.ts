import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import {
  advancedTactics,
  advancedTacticLine,
  advancedTacticRefutation,
  applyTacticRefutation,
  solvesAdvancedTactic,
} from "./brilliancyPack";
import {
  isAdvancedTacticsProgress,
  isPromotionTacticsProgress,
  legacyTacticIds,
  promotionTacticIds,
} from "./tacticProgress";

describe("Advanced tactics & Brilliant moves packs", () => {
  it("ships 14 legal multi-ply combinations across Brilliant (!!) and GM Motifs", () => {
    expect(advancedTactics).toHaveLength(14);
    expect(new Set(advancedTactics.map((t) => t.id)).size).toBe(14);
    expect(
      advancedTactics.filter((t) => t.category === "brilliance").length,
    ).toBe(6);
    expect(advancedTactics.filter((t) => t.category === "motifs").length).toBe(
      8,
    );

    for (const tactic of advancedTactics) {
      expect(solvesAdvancedTactic(tactic, tactic.answer), tactic.id).toBe(true);
      expect(solvesAdvancedTactic(tactic, "a1a8"), tactic.id).toBe(false);
      expect(tactic.hints).toHaveLength(3);

      const roots = [tactic.answer, ...Object.keys(tactic.alternates ?? {})];
      for (const root of roots) {
        const board = new Chess(tactic.fen);
        expect(solvesAdvancedTactic(tactic, root)).toBe(true);
        const line = advancedTacticLine(tactic, root)!;
        for (const uci of line.moves) {
          expect(board.move(uci), `${tactic.id}:${uci}`).toBeTruthy();
        }
        if (tactic.goal === "mate")
          expect(board.isCheckmate(), tactic.id).toBe(true);
        if (tactic.goal === "stalemate")
          expect(board.isStalemate(), tactic.id).toBe(true);
      }
      for (const [wrongUci, refutation] of Object.entries(
        tactic.refutations ?? {},
      )) {
        const probe = new Chess(tactic.fen);
        expect(solvesAdvancedTactic(tactic, wrongUci)).toBe(false);
        expect(
          probe.move(wrongUci),
          `${tactic.id}:refutation:${wrongUci}`,
        ).toBeTruthy();
        expect(applyTacticRefutation(probe, refutation)).toBe(true);
      }
    }

    // Spot-check outcomes on signature combinations
    const stalemate = advancedTactics.find(
      (t) => t.id === "defensive-stalemate-brilliance",
    )!;
    const sb = new Chess(stalemate.fen);
    for (const uci of [stalemate.answer, ...(stalemate.continuation ?? [])]) {
      sb.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
    }
    expect(sb.isStalemate()).toBe(true);

    const quietQueen = advancedTactics.find(
      (t) => t.id === "quiet-queen-en-prise",
    )!;
    const qb = new Chess(quietQueen.fen);
    for (const uci of [quietQueen.answer, ...(quietQueen.continuation ?? [])]) {
      qb.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
    }
    expect(qb.isCheckmate()).toBe(true);
  });

  it("proves every defence to the quiet and direct clearance mates is mated next move", () => {
    for (const [id, roots] of [
      ["quiet-queen-en-prise", ["h3h6", "h3g4", "h3g3"]],
      ["damiano-clearance-brilliancy", ["c1h6"]],
    ] as const) {
      const tactic = advancedTactics.find((t) => t.id === id)!;
      for (const root of roots) {
        const board = new Chess(tactic.fen);
        board.move(root);
        const replies = board.moves({ verbose: true });
        expect(replies.length).toBeGreaterThan(0);
        for (const reply of replies) {
          board.move(reply);
          const mate = board.moves({ verbose: true }).some((move) => {
            board.move(move);
            const result = board.isCheckmate();
            board.undo();
            return result;
          });
          expect(mate, `${id} ${root} ${reply.san}`).toBe(true);
          board.undo();
        }
      }
    }
  }, 30_000);

  it("proves the model clearance sacrifice mates against either king reply", () => {
    const tactic = advancedTactics.find(
      (t) => t.id === "damiano-clearance-brilliancy",
    )!;
    const board = new Chess(tactic.fen);
    board.move(tactic.answer);
    const replies = board.moves({ verbose: true });
    expect(replies.map((r) => r.san).sort()).toEqual(["Kg8", "Kxh7"]);
    for (const reply of replies) {
      board.move(reply);
      board.move("c1h6");
      const defences = board.moves({ verbose: true });
      expect(defences.length).toBeGreaterThan(0);
      for (const defence of defences) {
        board.move(defence);
        expect(
          board.moves().some((san) => san.endsWith("#")),
          defence.san,
        ).toBe(true);
        board.undo();
      }
      board.undo();
      board.undo();
    }
  });

  it("proves both immediate stalemate sacrifices are forced", () => {
    const tactic = advancedTactics.find(
      (t) => t.id === "defensive-stalemate-brilliance",
    )!;
    for (const root of [
      tactic.answer,
      ...Object.keys(tactic.alternates ?? {}),
    ]) {
      const board = new Chess(tactic.fen);
      const branch = advancedTacticLine(tactic, root)!;
      board.move(root);
      expect(
        board.moves({ verbose: true }).map((move) => move.from + move.to),
      ).toEqual([branch.moves[1]]);
      board.move(branch.moves[1]);
      expect(board.isStalemate()).toBe(true);
    }
  });

  it("rejects the refuted rook check and verifies the queen-trade counterexample", () => {
    const tactic = advancedTactics.find(
      (t) => t.id === "zwischenzug-rook-check",
    )!;
    const board = new Chess(tactic.fen);
    expect(board.move("e1e8").san).toBe("Re8+");
    expect(board.move(tactic.refutations!["e1e8"].reply).san).toBe("Qf8");
    expect(solvesAdvancedTactic(tactic, "e1e8")).toBe(false);
    expect(solvesAdvancedTactic(tactic, "d1d6")).toBe(true);
    const counter = new Chess(tactic.fen);
    counter.move("d1d6");
    counter.move("b4e1");
    expect(counter.move("d6d8").san).toBe("Qxd8#");
    expect(counter.isCheckmate()).toBe(true);
    const quiet = advancedTactics.find((t) => t.id === "quiet-queen-en-prise")!;
    const escape = new Chess(quiet.fen);
    escape.move("h3h4");
    escape.move(quiet.refutations!["h3h4"].reply);
    expect(escape.moves().some((san) => san.endsWith("#"))).toBe(false);
  });

  it("proves the windmill model and every alternative defence reaches mate", () => {
    const tactic = advancedTactics.find(
      (t) => t.id === "windmill-queen-harvest",
    )!;
    const board = new Chess(tactic.fen);
    board.move(tactic.answer);
    expect(board.moves()).toEqual(["Kh8"]);
    board.move("g8h8");
    board.move("g7g5");
    const branches = {
      Rf6: ["b2f6"],
      Qe5: ["b2e5", "f8f6", "e5f6"],
      Qc3: ["b2c3", "f8f6", "c3f6"],
    } as const;
    expect(board.moves().sort()).toEqual(Object.keys(branches).sort());
    for (const [defence, moves] of Object.entries(branches)) {
      const branch = new Chess(board.fen());
      branch.move(defence);
      if (defence === "Qe5") {
        const refutation = advancedTacticRefutation(
          tactic,
          branch.fen(),
          "g5e5",
        )!;
        expect(refutation.reply).toBe("h8g7");
        const wrong = new Chess(branch.fen());
        wrong.move("g5e5");
        expect(applyTacticRefutation(wrong, refutation)).toBe(true);
        expect(wrong.moves().some((san) => san.endsWith("#"))).toBe(false);
        expect(
          advancedTacticRefutation(tactic, tactic.fen, "g5e5"),
        ).toBeUndefined();
      }
      for (const [step, move] of moves.entries()) {
        branch.move(move);
        if (moves.length === 3 && step === 0)
          expect(branch.moves()).toEqual(["Rf6"]);
      }
      expect(branch.isCheckmate(), defence).toBe(true);
    }
    // The old demonstration stopped after taking the queen instead of mating.
    board.move("Rf6");
    const old = new Chess(board.fen());
    old.move("g5a5");
    expect(old.isCheckmate()).toBe(false);
    expect(board.move("b2f6").san).toBe("Bxf6#");
    expect(board.isCheckmate()).toBe(true);
  });

  it("proves tempting moves escape the stated mate horizon after the actual defence", () => {
    function mateWithinTwo(board: Chess) {
      return board.moves({ verbose: true }).some((move) => {
        board.move(move);
        const replies = board.moves({ verbose: true });
        const mate =
          board.isCheckmate() ||
          (replies.length > 0 &&
            replies.every((reply) => {
              board.move(reply);
              const immediate = board.moves().some((san) => san.endsWith("#"));
              board.undo();
              return immediate;
            }));
        board.undo();
        return mate;
      });
    }
    const targets = {
      "opera-queen-brilliancy": 1,
      "bodens-mate-sacrifice": 1,
      "anastasia-double-sacrifice": 2,
      "reti-double-check-brilliancy": 2,
      "smothered-legacy": 1,
    };
    for (const [id, remaining] of Object.entries(targets)) {
      const tactic = advancedTactics.find((t) => t.id === id)!;
      expect(Object.keys(tactic.refutations!).length).toBeGreaterThan(0);
      for (const [attempt, defence] of Object.entries(tactic.refutations!)) {
        const board = new Chess(tactic.fen);
        expect(advancedTacticRefutation(tactic, board.fen(), attempt)).toEqual(
          defence,
        );
        board.move(attempt);
        expect(applyTacticRefutation(board, defence)).toBe(true);
        expect(
          remaining === 1
            ? board.moves().some((san) => san.endsWith("#"))
            : mateWithinTwo(board),
          id + ":" + attempt,
        ).toBe(false);
      }
    }
  }, 30_000);

  it("counts the actual material after the overloaded defender model", () => {
    const tactic = advancedTactics.find(
      (t) => t.id === "interference-back-rank",
    )!;
    const board = new Chess(tactic.fen);
    for (const move of advancedTacticLine(tactic)!.moves) board.move(move);
    const material = (color: "w" | "b") =>
      board
        .board()
        .flat()
        .filter((piece) => piece?.color === color)
        .map((piece) => piece!.type)
        .sort();
    expect(material("w")).toEqual(["k", "p", "p", "p", "p", "p", "r"]);
    expect(material("b")).toEqual(["b", "k", "p", "p", "p", "p", "p", "r"]);
    board.move("d8f8");
    board.move("g8f8");
    expect(material("w")).toEqual(["k", "p", "p", "p", "p", "p"]);
    expect(material("b")).toEqual(["k", "p", "p", "p", "p", "p", "r"]);
  });

  it("proves unique shortest promotion mates and the immediate draws", () => {
    for (const [id, horizon] of [
      ["knight-promotion-mate", 1],
      ["rook-promotion-mate", 2],
    ] as const) {
      const tactic = advancedTactics.find((t) => t.id === id)!;
      const board = new Chess(tactic.fen);
      const winningRoots: string[] = [];
      for (const move of board.moves({ verbose: true })) {
        board.move(move);
        const replies = board.moves({ verbose: true });
        const forcedMate =
          board.isCheckmate() ||
          (horizon === 2 &&
            !board.isGameOver() &&
            replies.length > 0 &&
            replies.every((reply) => {
              board.move(reply);
              const mate = board
                .moves({ verbose: true })
                .some((m) => m.san.endsWith("#"));
              board.undo();
              return mate;
            }));
        if (forcedMate) winningRoots.push(move.lan);
        if (move.lan === tactic.answer && horizon === 2) {
          expect(replies.map((r) => r.lan)).toEqual(["h2h3"]);
          board.move(replies[0]);
          expect(
            board
              .moves({ verbose: true })
              .filter((m) => m.san.endsWith("#"))
              .map((m) => m.lan),
          ).toEqual(["f1h1"]);
          board.undo();
        }
        board.undo();
      }
      expect(winningRoots).toEqual([tactic.answer]);
      for (const [root, refutation] of Object.entries(tactic.refutations!)) {
        board.move(root);
        expect(refutation.reply).toBeNull();
        expect(applyTacticRefutation(board, refutation)).toBe(true);
        expect(board.isGameOver()).toBe(true);
        expect(board.isCheckmate()).toBe(false);
        expect(
          refutation.terminal === "stalemate"
            ? board.isStalemate()
            : board.isInsufficientMaterial(),
        ).toBe(true);
        board.undo();
      }
    }
  });

  it("covers every opponent reply to the Réti and windmill practice branches", () => {
    for (const [id, lengths] of [
      ["reti-double-check-brilliancy", [5, 5]],
      ["windmill-queen-harvest", [7, 7, 5]],
    ] as const) {
      const tactic = advancedTactics.find((t) => t.id === id)!;
      const seen = new Map<string, Set<string>>();
      const required = new Map<string, string[]>();
      expect(tactic.defences!.length).toBe(lengths.length - 1);
      for (const [branch, length] of lengths.entries()) {
        const line = advancedTacticLine(tactic, tactic.answer, branch)!;
        expect(line.moves).toHaveLength(length);
        const board = new Chess(tactic.fen);
        for (const [ply, move] of line.moves.entries()) {
          if (ply % 2 === 1) {
            const fen = board.fen();
            const replies = seen.get(fen) ?? new Set<string>();
            replies.add(move);
            seen.set(fen, replies);
            required.set(
              fen,
              board
                .moves({ verbose: true })
                .map((m) => m.lan)
                .sort(),
            );
          }
          board.move(move);
          expect(board.isCheckmate(), id + ":" + branch + ":" + ply).toBe(
            ply === length - 1,
          );
        }
        expect(board.turn()).toBe("b");
      }
      for (const [fen, replies] of seen) {
        expect([...replies].sort(), fen).toEqual(required.get(fen));
      }
    }
  });

  it("validates saved completion progress", () => {
    expect(isAdvancedTacticsProgress(["opera-queen-brilliancy"])).toBe(true);
    expect(isAdvancedTacticsProgress(["nonexistent"])).toBe(false);
    expect(advancedTactics.map((t) => t.id)).toEqual([
      ...legacyTacticIds,
      ...promotionTacticIds,
    ]);
    expect(isAdvancedTacticsProgress(["knight-promotion-mate"])).toBe(false);
    expect(
      isPromotionTacticsProgress([
        "knight-promotion-mate",
        "rook-promotion-mate",
      ]),
    ).toBe(true);
    expect(isPromotionTacticsProgress(["opera-queen-brilliancy"])).toBe(false);
    expect(
      isPromotionTacticsProgress([
        "knight-promotion-mate",
        "knight-promotion-mate",
      ]),
    ).toBe(false);
  });
});

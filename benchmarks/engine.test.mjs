import assert from "node:assert/strict";
import test from "node:test";
import { Chess } from "chess.js";
import { createEngine, ENGINE_CONFIGS } from "./engine.mjs";

test("Lite follows played history and reports a Black mating line from White's perspective", async () => {
  // After Kg1-h1 Black has mate in one. Sending just the starting FEN
  // instead of the move history would search for a White reply.
  const initialFen = "8/8/8/8/8/5kq1/8/6K1 w - - 0 1";
  const board = new Chess(initialFen);
  board.move("Kh1");
  const lite = await createEngine("lite");
  try {
    const input = { initialFen, moves: ["g1h1"], board };
    const result = await lite.evaluate(input);
    assert.equal(result.cp, -10000);
    assert.equal(result.mate, -1);
    assert.equal(result.depth, ENGINE_CONFIGS.lite.depth);
    assert.ok(result.nodes > 0);
    assert.deepEqual(await lite.evaluate(input), result);
    board.move(result.best);
    assert.ok(board.isCheckmate());
    const terminal = await lite.evaluate({
      initialFen,
      board,
      moves: [...input.moves, result.best],
    });
    assert.equal(terminal.terminal, "checkmate");
    assert.equal(terminal.nodes, 0);
    assert.equal(terminal.cp, -10000);
  } finally {
    await lite.close();
  }
});

test("Full returns a scored legal principal variation at the reference budget", async () => {
  const full = await createEngine("full");
  try {
    const board = new Chess();
    const result = await full.evaluate({ board, moves: [] });
    assert.equal(result.best, result.pv[0]);
    assert.ok(result.nodes > 0);
    assert.ok(result.depth > 0);
    assert.ok(Number.isFinite(result.cp));
    assert.ok(
      result.lines.length >= 1 &&
        result.lines.length <= ENGINE_CONFIGS.full.multiPV,
    );
    for (const line of result.lines) {
      assert.equal(line.depth, result.depth);
      const position = new Chess();
      for (const move of line.pv) position.move(move);
    }
  } finally {
    await full.close();
  }
});

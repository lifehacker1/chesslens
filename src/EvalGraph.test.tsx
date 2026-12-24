import { test, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EvalGraph } from "./EvalGraph";
import type { Evaluation } from "./game";

test("partial timeline separates pending positions from real equality and mate", () => {
  const zero = { cp: 0, depth: 8, best: "e2e4" };
  const evaluations: Record<number, Evaluation> = {
    0: zero,
    1: zero,
    3: { ...zero, mate: 2 },
  };
  function chart(ply: number) {
    return renderToStaticMarkup(
      <EvalGraph
        moves={["e4", "e5", "Nf3", "Nc6"].map((san, i) => ({
          san,
          color: i % 2 ? "b" : "w",
        }))}
        evaluations={evaluations}
        grades={{}}
        currentPly={ply}
        onSelectPly={() => {}}
      />,
    );
  }
  expect(chart(1)).toContain("+0.00");
  expect(chart(2)).toContain("Pending");
  expect(chart(3)).toContain("M2");
  expect(chart(4)).toContain('data-evaluated-from="0" data-evaluated-to="1"');
  expect(chart(4)).toContain('data-evaluated-from="3" data-evaluated-to="3"');
  evaluations[2] = zero;
  evaluations[4] = zero;
  expect(chart(4)).toContain('data-evaluated-from="0" data-evaluated-to="4"');
});

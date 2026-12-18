import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { GameWinner } from "./GameWinner";

test.each([
  ["1-0", "w", true],
  ["1-0", "b", false],
  ["0-1", "w", false],
  ["0-1", "b", true],
  ["1/2-1/2", "w", false],
  ["1/2-1/2", "b", false],
  ["*", "w", false],
  [undefined, "b", false],
] as const)(
  "winner marker for result %s and side %s",
  (result, side, visible) => {
    const markup = renderToStaticMarkup(
      createElement(GameWinner, { result, side }),
    );
    if (visible) expect(markup).toContain('aria-label="Winner"');
    else expect(markup).toBe("");
  },
);

import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ListNumber } from "./ListNumber";

describe("shared list ordinal", () => {
  it("keeps a result-wide minimum across five-digit boundaries", () => {
    for (const [position, label] of [
      [1, "01"],
      [9, "09"],
      [10, "10"],
      [30, "30"],
      [31, "31"],
      [99, "99"],
      [100, "100"],
      [9999, "9999"],
      [10000, "10000"],
    ] as const) {
      const markup = renderToStaticMarkup(
        <ListNumber position={position} total={10729} />,
      );
      expect(markup).toContain('style="min-width:5ch"');
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain(">" + label + "</span>");
    }
    const filtered = renderToStaticMarkup(
      <ListNumber position={1} total={3} />,
    );
    expect(filtered).toContain('style="min-width:2ch"');
    expect(filtered).toContain(">01</span>");
  });
});

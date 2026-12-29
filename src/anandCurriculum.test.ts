import { describe, expect, it } from "vitest";
import { anandModules, anandProgress } from "./anandCurriculum";
import { type CoachCompletion } from "./coachProgress";

const all = anandModules.flatMap((m) => m.decisions);
const event = (
  pointId: string,
  outcome: CoachCompletion["outcome"],
  i = 0,
): CoachCompletion => ({
  pointId,
  outcome,
  completedAt: 1 + i,
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
});

describe("Anand connected coaching path", () => {
  it("uses eleven unique recorded decisions in four modules, including both colours", () => {
    expect(anandModules.map((m) => m.decisions.length)).toEqual([4, 2, 3, 2]);
    expect(all.map((d) => d.pointId)).toEqual([
      "master-v1:anand-gao-najdorf-2026:16",
      "master-v1:anand-gao-najdorf-2026:18",
      "master-v1:anand-gao-najdorf-2026:20",
      "master-v1:anand-gao-najdorf-2026:24",
      "master-v1:anand-nie-blitz-2026:42",
      "master-v1:erigaisi-anand-blitz-2026:31",
      "master-v1:aronian-anand-wijk-2013:31",
      "master-v1:aronian-anand-wijk-2013:33",
      "master-v1:aronian-anand-wijk-2013:45",
      "master-v1:anand-petrov-passed-pawn-2026:76",
      "master-v1:anand-petrov-passed-pawn-2026:78",
    ]);
    expect(anandProgress([])).toMatchObject({
      total: 11,
      solved: 0,
      next: all[0],
    });
  });
  it("preserves all seven prior completions and selects the new opening", () => {
    expect(
      anandProgress(all.slice(4).map((d, i) => event(d.pointId, "solved", i))),
    ).toMatchObject({ total: 11, solved: 7, next: all[0] });
  });
  it("counts each point once, preserves strongest evidence and ignores unrelated history", () => {
    const p = anandProgress([
      event(all[0].pointId, "revealed"),
      event(all[0].pointId, "assisted", 1),
      event(all[0].pointId, "revealed", 2),
      event(all[1].pointId, "solved", 3),
      event(all[1].pointId, "assisted", 4),
      event(all[1].pointId, "solved", 5),
      event(all[3].pointId, "revealed", 6),
      event("master-v1:other-game:31", "solved", 7),
    ]);
    expect(p).toMatchObject({
      total: 11,
      solved: 1,
      assisted: 1,
      revealed: 1,
      next: all[2],
    });
  });
  it("revisits assisted and revealed positions after unseen decisions, then finishes", () => {
    const events = all.map((d, i) =>
      event(
        d.pointId,
        i === 2 ? "revealed" : i === 3 ? "assisted" : "solved",
        i,
      ),
    );
    expect(anandProgress(events).next).toMatchObject(all[2]);
    events.push(event(all[2].pointId, "solved", 11));
    expect(anandProgress(events).next).toMatchObject(all[3]);
    events.push(event(all[3].pointId, "solved", 12));
    expect(anandProgress(events)).toMatchObject({
      solved: 11,
      assisted: 0,
      revealed: 0,
      next: undefined,
    });
  });
});

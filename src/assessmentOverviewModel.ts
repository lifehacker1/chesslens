import { Chess } from "chess.js";
import {
  questionsForTrack,
  type DisplayScorecardTrack,
  type ScorecardTrack,
} from "./scorecardTracks";
import {
  retentionState,
  retentionQuestions,
  RETENTION_DURATION_MS,
} from "./checkEvasionRetention";
import { isScorecardTime, type ScorecardAttempt } from "./scorecardAttempts";
import { conversionForms, conversionOutcome } from "./conversionAssessment";
import type { PlaySession } from "./playStorage";

type OverviewRow = {
  track: DisplayScorecardTrack;
  text: string;
  priority: number;
  delayed?: "waiting" | "due" | "in progress" | "complete" | "unavailable";
  availableAt?: number;
  delayedScore?: string;
};

const unavailable = (track: DisplayScorecardTrack): OverviewRow => ({
  track,
  text: "History unavailable",
  priority: 0,
});

// Only complete, ordered, legal, fixed-duration forms are comparable. An
// unfinished record is progress, never a correctness result.
function firstMoveRow(
  track: ScorecardTrack,
  attempts: readonly ScorecardAttempt[],
  now: number,
): OverviewRow {
  const questions = questionsForTrack(track);
  const relevant = attempts.filter((a) => a.positionId.startsWith(track + ":"));
  const rows = new Map(relevant.map((a) => [a.positionId, a]));
  if (
    rows.size !== relevant.length ||
    relevant.some((a) => !questions.some((q) => q.id === a.positionId))
  )
    return unavailable(track);
  let previous = 0,
    count = 0,
    pending = false,
    missing = false;
  const scores = { before: 0, after: 0 };
  for (const q of questions) {
    const a = rows.get(q.id);
    if (!a) {
      missing = true;
      continue;
    }
    if (
      missing ||
      pending ||
      !isScorecardTime(a.startedAt) ||
      !isScorecardTime(a.deadlineAt) ||
      a.startedAt < previous ||
      a.startedAt > now ||
      a.deadlineAt - a.startedAt !== RETENTION_DURATION_MS
    )
      return unavailable(track);
    if (!a.result) {
      pending = true;
      continue;
    }
    const r = a.result;
    const end = a.startedAt + r.elapsedMs;
    if (!isScorecardTime(end) || end > now || end < a.startedAt)
      return unavailable(track);
    if (r.kind === "timeout") {
      if (end !== a.deadlineAt) return unavailable(track);
    } else if (r.kind === "move") {
      if (end >= a.deadlineAt) return unavailable(track);
      try {
        new Chess(q.fen).move(r.uci);
      } catch {
        return unavailable(track);
      }
      if (q.accepted.includes(r.uci)) scores[q.stage]++;
    } else return unavailable(track);
    count++;
    previous = end;
  }
  const n = questions.length / 2;
  if (count === questions.length)
    return {
      track,
      text: `Before ${scores.before}/${n} · After ${scores.after}/${n}`,
      priority: 0,
    };
  if (count === 0 && !pending)
    return { track, text: "Not started", priority: 1 };
  if (count === n && !pending)
    return { track, text: "Second check due", priority: 2 };
  return {
    track,
    text: `${count < n ? "First" : "Second"} check in progress · ${count < n ? count : count - n}/${n} answered`,
    priority: pending ? 4 : 3,
  };
}

function conversionRow(
  records: readonly [PlaySession | null, PlaySession | null],
): OverviewRow {
  const [before, after] = records;
  const [b, a] = conversionForms.map((f, i) =>
    conversionOutcome(f, records[i]),
  );
  const track = "conversion" as const;
  if (
    b === "Invalid assessment record" ||
    a === "Invalid assessment record" ||
    (after &&
      (!before ||
        before.status === "in-progress" ||
        after.createdAt < before.updatedAt))
  )
    return unavailable(track);
  if (!before) return { track, text: "Not started", priority: 1 };
  const priority =
    before.status === "in-progress" || after?.status === "in-progress"
      ? 4
      : !after
        ? 2
        : 0;
  return { track, text: `Before: ${b} · After: ${a}`, priority };
}

export function assessmentOverview(
  attempts: readonly ScorecardAttempt[],
  conversion: readonly [PlaySession | null, PlaySession | null],
  now: number,
) {
  const rows = [
    firstMoveRow("rook-v1", attempts, now),
    firstMoveRow("check-evasion-v1", attempts, now),
    conversionRow(conversion),
  ];
  const defense = rows[1];
  const delayed = retentionState(attempts, now);
  if (defense.text === "History unavailable" || delayed.status === "invalid")
    defense.delayed = "unavailable";
  else if (delayed.status === "waiting") {
    defense.delayed = "waiting";
    defense.availableAt = delayed.availableAt;
  } else if (delayed.status === "ready" || delayed.status === "active") {
    defense.delayed = delayed.status === "ready" ? "due" : "in progress";
    defense.priority = delayed.status === "active" ? 4 : 3;
  } else if (delayed.status === "complete") {
    defense.delayed = "complete";
    const correct = retentionQuestions.filter((q) => {
      const result = attempts.find((a) => a.positionId === q.id)?.result;
      return result?.kind === "move" && q.accepted.includes(result.uci);
    }).length;
    defense.delayedScore = `${correct}/${retentionQuestions.length}`;
  }
  const next = rows.reduce<OverviewRow | undefined>(
    (best, row) => (row.priority > (best?.priority ?? 0) ? row : best),
    undefined,
  )?.track;
  return { rows, next };
}

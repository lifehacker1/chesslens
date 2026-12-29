import { Chess } from "chess.js";
import { isScorecardTime, type ScorecardAttempt } from "./scorecardAttempts";
import { questionsForTrack } from "./scorecardTracks";

export const RETENTION_DELAY_MS = 7 * 24 * 60 * 60 * 1000;
export const RETENTION_DURATION_MS = 90_000;
export const retentionQuestions = [
  {
    fen: "r2qk1nr/1p2bppp/p2p4/3Pp3/4P1b1/4Bn2/PP3PPP/RN1QRBK1 w kq - 0 12",
    accepted: ["g2f3"],
    rationale:
      "Capture the checking knight with the pawn. Qxf3 loses the queen to Bxf3; Kh1 leaves the rook to Nxe1.",
    source:
      "https://lichess.org/broadcast/tournament-of-peace-2025/round-5/2a190Sjn/5FTbnwhr",
  },
  {
    fen: "2r3k1/pp3ppp/2rb1n2/4pq2/8/2NP1n2/PPPB1PPP/2RQR1K1 w - - 0 18",
    accepted: ["d1f3"],
    rationale:
      "Qxf3 removes the checking knight and offers a queen trade. gxf3 exposes the king to Qh3; moving the king leaves the fork.",
    source:
      "https://lichess.org/broadcast/german-bundesliga-202526/round-11/AlyVP7Tj/ZONzz1JK",
  },
  {
    fen: "2r2rk1/1q2Nppp/p2pb3/2n1p1P1/4P2P/5P2/1PP2B2/1K1RQB1R b - - 0 22",
    accepted: ["b7e7"],
    rationale:
      "Qxe7 removes the checking knight. Kh8 allows Nxc8 and loses the exchange.",
    source:
      "https://lichess.org/broadcast/european-corporate-chess-championship-2025/round-5/GAFS9TaY/qGKa83L0",
  },
].map((p, index) => ({
  ...p,
  id: `check-evasion-retention-v1:after-${index + 1}`,
  number: index + 1,
  stage: "delayed" as const,
  objective: "Escape check without losing unnecessary material.",
}));

type Question = { id: string; fen: string };
function validEnd(
  row: ScorecardAttempt,
  q: Question,
  earliest: number,
  now: number,
) {
  if (
    !isScorecardTime(row.startedAt) ||
    !isScorecardTime(row.deadlineAt) ||
    row.deadlineAt - row.startedAt !== RETENTION_DURATION_MS ||
    row.startedAt < earliest ||
    row.startedAt > now
  )
    return null;
  if (!row.result) return row.startedAt;
  const end = row.startedAt + row.result.elapsedMs;
  if (
    !isScorecardTime(end) ||
    end > now ||
    end < row.startedAt ||
    end > row.deadlineAt
  )
    return null;
  if (row.result.kind === "timeout") return end === row.deadlineAt ? end : null;
  if (end >= row.deadlineAt) return null;
  try {
    new Chess(q.fen).move(row.result.uci);
    return end;
  } catch {
    return null;
  }
}

type RetentionState =
  | { status: "incomplete" }
  | { status: "invalid" }
  | {
      status: "waiting" | "ready" | "active" | "complete";
      completedAt: number;
      availableAt: number;
      count: number;
      firstStartedAt: number | null;
    };

/** A syntactically valid restored ledger is not necessarily valid timing evidence. */
export function retentionState(
  attempts: readonly ScorecardAttempt[],
  now: number,
): RetentionState {
  if (!isScorecardTime(now)) return { status: "invalid" };
  const rows = new Map(attempts.map((row) => [row.positionId, row]));
  if (
    rows.size !== attempts.length ||
    attempts.some(
      (row) =>
        row.positionId.startsWith("check-evasion-retention-v1:") &&
        !retentionQuestions.some((q) => q.id === row.positionId),
    )
  )
    return { status: "invalid" };
  let previous = 0;
  for (const q of questionsForTrack("check-evasion-v1")) {
    const row = rows.get(q.id);
    if (!row?.result) return { status: "incomplete" };
    const end = validEnd(row, q, previous, now);
    if (end === null) return { status: "invalid" };
    previous = end;
  }
  const completedAt = previous;
  const availableAt = completedAt + RETENTION_DELAY_MS;
  if (!isScorecardTime(availableAt)) return { status: "invalid" };
  previous = availableAt;
  let count = 0;
  let firstStartedAt: number | null = null;
  let active = false;
  let gap = false;
  for (const q of retentionQuestions) {
    const row = rows.get(q.id);
    if (!row) {
      gap = true;
      continue;
    }
    if (gap || active) return { status: "invalid" };
    const end = validEnd(row, q, previous, now);
    if (end === null) return { status: "invalid" };
    firstStartedAt ??= row.startedAt;
    if (!row.result) active = true;
    else {
      count++;
      previous = end;
    }
  }
  const status =
    count === retentionQuestions.length
      ? "complete"
      : active
        ? "active"
        : now < availableAt
          ? "waiting"
          : "ready";
  return { status, completedAt, availableAt, count, firstStartedAt };
}

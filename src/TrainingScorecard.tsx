import { NextActivity } from "./LessonPicker";
import { usePortraitPhone } from "./usePortraitPhone";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { LearnLessonFrame } from "./LearnLessonFrame";
import { LearnBoardControls, LearnBoardPanel } from "./LearnBoardActions";
import { StudyBoard } from "./StudyBoard";
import { ActionButton, ActionGroup, StatusBanner } from "./uiPrimitives";
import {
  finishScorecardAttempt,
  listScorecardAttempts,
  startScorecardAttempt,
  type ScorecardAttempt,
} from "./learningStorage";
import { scorecardPairs } from "./scorecardPositions";

const limitMs = 90000;
const stages = ["before", "after"] as const;
const questions = stages.flatMap((stage) =>
  scorecardPairs.map((pair, index) => ({
    ...pair[stage],
    stage,
    objective: pair.objective,
    id: `rook-v1:${stage}-${index + 1}`,
    number: index + 1,
  })),
);

function san(fen: string, uci: string) {
  try {
    return new Chess(fen).move(uci).san;
  } catch {
    return uci;
  }
}

export function TrainingScorecard({
  onBack,
  onTrain,
}: {
  onBack: () => void;
  onTrain: () => void;
}) {
  const portrait = usePortraitPhone();
  const [attempts, setAttempts] = useState<ScorecardAttempt[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [flipped, setFlipped] = useState(false);
  const pending = useRef(false);
  const failed = useRef<
    (() => Promise<ScorecardAttempt[] | ScorecardAttempt>) | undefined
  >(undefined);
  const entries = new Map((attempts ?? []).map((row) => [row.positionId, row]));
  const next = questions.find((q) => !entries.get(q.id)?.result);
  const attempt = next && entries.get(next.id);
  const betweenChecks =
    next?.stage === "after" && next.number === 1 && !attempt;
  const deadline = attempt?.deadlineAt;
  const remaining = deadline
    ? Math.max(0, Math.ceil((deadline - now) / 1000))
    : 0;
  const update = useCallback(
    async (action: () => Promise<ScorecardAttempt[] | ScorecardAttempt>) => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setError("");
      failed.current = undefined;
      try {
        const result = await action();
        setAttempts((previous) =>
          Array.isArray(result)
            ? result
            : [
                ...(previous ?? []).filter(
                  (r) => r.positionId !== result.positionId,
                ),
                result,
              ],
        );
        setNow(Date.now());
      } catch {
        failed.current = action;
        setError("The scorecard could not be saved on this device. Try again.");
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [],
  );

  useEffect(() => {
    void update(listScorecardAttempts);
  }, [update]);

  const id = next?.id;
  useEffect(() => {
    if (!id || !deadline || error) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      if (at >= deadline)
        void update(() => finishScorecardAttempt(id, null, at));
    };
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [deadline, error, id, update]);

  function summarize(stage: (typeof stages)[number]) {
    return questions
      .filter((q) => q.stage === stage)
      .reduce(
        (sum, q) => {
          const result = entries.get(q.id)?.result;
          return {
            correct:
              sum.correct +
              Number(
                result?.kind === "move" && q.accepted.includes(result.uci),
              ),
            timeouts: sum.timeouts + Number(result?.kind === "timeout"),
            time: sum.time + (result?.elapsedMs ?? 0),
          };
        },
        { correct: 0, timeouts: 0, time: 0 },
      );
  }

  return (
    <LearnLessonFrame
      title="Training scorecard"
      heading="Rook endings: before and after"
      className="training-scorecard"
      onBack={onBack}
    >
      {error && (
        <StatusBanner tone="alert">
          {error}{" "}
          <ActionButton
            onClick={() => void update(failed.current ?? listScorecardAttempts)}
          >
            Retry
          </ActionButton>
        </StatusBanner>
      )}
      {!attempts ? (
        !error && <p role="status">Loading scorecard…</p>
      ) : next ? (
        <>
          <h3>
            {betweenChecks
              ? "First check complete"
              : `${next.stage === "before" ? "First check" : "Second check"} · ${next.number}/${scorecardPairs.length}`}
          </h3>
          {!attempt ? (
            <>
              {next.number === 1 && (
                <p>
                  {betweenChecks &&
                    "Practise the Capablanca rook endings, or continue directly to the second check. "}
                  Play your first move in {scorecardPairs.length} fresh
                  positions. You have 90 seconds per position. Answers stay
                  hidden until both checks are complete.
                </p>
              )}
              <ActionGroup
                className="scorecard-assessment-actions"
                aria-label="Assessment actions"
              >
                {betweenChecks && (
                  <ActionButton variant="primary" onClick={onTrain}>
                    Practise rook endings
                  </ActionButton>
                )}
                <ActionButton
                  variant={betweenChecks ? "secondary" : "primary"}
                  disabled={busy}
                  onClick={() => {
                    setFlipped(false);
                    void update(() => startScorecardAttempt(next.id, limitMs));
                  }}
                >
                  {next.number === 1
                    ? next.stage === "before"
                      ? portrait
                        ? "Start first check"
                        : "Start baseline"
                      : "Start second check without practice"
                    : "Start next position"}
                </ActionButton>
              </ActionGroup>
            </>
          ) : (
            <>
              <p>
                {new Chess(next.fen).turn() === "w" ? "White" : "Black"} to
                move. {next.objective}
              </p>
              <p role="timer" aria-label="Time remaining">
                {remaining}s remaining
              </p>
              <LearnBoardPanel>
                <StudyBoard
                  fen={next.fen}
                  flipped={(new Chess(next.fen).turn() === "b") !== flipped}
                  label="Scorecard board"
                  onMove={
                    error || busy || remaining === 0
                      ? undefined
                      : (uci) => {
                          const at = Date.now();
                          void update(() =>
                            finishScorecardAttempt(next.id, uci, at),
                          );
                        }
                  }
                />
                <LearnBoardControls
                  flipped={(new Chess(next.fen).turn() === "b") !== flipped}
                  onFlip={() => setFlipped(!flipped)}
                />
              </LearnBoardPanel>
              <p className="muted">
                Your first legal move is submitted. The timer keeps running if
                you leave or reload.
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <h3>First-move results</h3>
          {stages.map((stage) => {
            const result = summarize(stage);
            return (
              <p key={stage}>
                <strong>{stage === "before" ? "Before" : "After"}:</strong>{" "}
                {result.correct}/{scorecardPairs.length} met the objective ·{" "}
                {result.timeouts}{" "}
                {result.timeouts === 1 ? "timeout" : "timeouts"} ·{" "}
                {Math.round(result.time / 1000)}s total
              </p>
            );
          })}
          <p className="muted">
            This small pilot measures first decisions, not your rating or
            whether you can play out the whole ending.
          </p>
          <NextActivity
            label="Practise a championship ending"
            onClick={onTrain}
          />
          <details className="learn-disclosure">
            <summary>Review the decisions</summary>
            <ol>
              {questions.map((q) => {
                const result = entries.get(q.id)?.result;
                return (
                  <li key={q.id}>
                    <strong>
                      {q.stage === "before" ? "Before" : "After"} {q.number}:
                    </strong>{" "}
                    {result?.kind === "move"
                      ? `You played ${san(q.fen, result.uci)}.`
                      : "Time expired."}{" "}
                    {q.rationale} One move that meets the objective:{" "}
                    {san(q.fen, q.accepted[0])}.
                  </li>
                );
              })}
            </ol>
          </details>
        </>
      )}
    </LearnLessonFrame>
  );
}

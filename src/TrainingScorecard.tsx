import { NextActivity } from "./LessonList";
import { usePortraitPhone } from "./usePortraitPhone";
import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { LearnLessonFrame } from "./LearnLessonFrame";
import { LearnBoardControls, LearnBoardPanel } from "./LearnBoardActions";
import { StudyBoard } from "./StudyBoard";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  TabStrip,
} from "./uiPrimitives";
import {
  finishScorecardAttempt,
  listCoachCompletions,
  listScorecardAttempts,
  startScorecardAttempt,
  type ScorecardAttempt,
} from "./learningStorage";
import {
  assessmentDefinitions,
  allAssessmentTracks,
  questionsForTrack,
  defenseCoachPoints,
  stages,
  type ScorecardTrack,
  type DisplayScorecardTrack,
} from "./scorecardTracks";
import { coachPracticeWindow, type CoachCompletion } from "./coachProgress";

const limitMs = 90000;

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
  track,
  onTrack,
  onDefenseTrain,
}: {
  onBack: () => void;
  onTrain: () => void;
  track: ScorecardTrack;
  onTrack: (track: DisplayScorecardTrack) => void;
  onDefenseTrain: (gameId: string) => void;
}) {
  const portrait = usePortraitPhone();
  const definition = assessmentDefinitions[track];
  const questions = questionsForTrack(track);
  const pairs = definition.pairs;
  const defense = track === "check-evasion-v1";
  const [coachHistory, setCoachHistory] = useState<CoachCompletion[] | null>(
    null,
  );
  const [coachHistoryError, setCoachHistoryError] = useState(false);
  const loadCoach = useCallback(async () => {
    try {
      setCoachHistory(await listCoachCompletions());
      setCoachHistoryError(false);
    } catch {
      setCoachHistory(null);
      setCoachHistoryError(true);
    }
  }, []);
  useEffect(() => {
    if (defense) void loadCoach();
  }, [defense, loadCoach]);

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
  const baseline = questions
    .filter((q) => q.stage === "before")
    .flatMap((q) => (entries.has(q.id) ? [entries.get(q.id)!] : []));
  const after = questions
    .filter((q) => q.stage === "after")
    .flatMap((q) => (entries.has(q.id) ? [entries.get(q.id)!] : []));
  const coachEvidence =
    coachHistory &&
    coachPracticeWindow(
      coachHistory,
      baseline.length === pairs.length ? baseline : [],
      after,
      defenseCoachPoints.map((p) => p.pointId),
    );
  const solvedCount = coachEvidence?.filter((p) => p.solved).length ?? 0;
  const coachComplete =
    coachEvidence !== null && solvedCount === defenseCoachPoints.length;
  const nextCoach =
    defenseCoachPoints.find((p, i) => !coachEvidence?.[i].solved) ??
    defenseCoachPoints[0];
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

  const activeTitle = defense ? "Check evasion" : "Rook endings";
  const activeAttempt = !!(next && attempt);
  const stageLabel = next
    ? `${next.stage === "before" ? "First check" : "Second check"} · ${next.number}/${pairs.length}`
    : "";
  return (
    <LearnLessonFrame
      title={activeAttempt ? activeTitle : "Training scorecard"}
      heading={activeAttempt ? activeTitle : definition.heading}
      className="training-scorecard"
      onBack={onBack}
    >
      {attempts && !attempt && !busy && (
        <TabStrip
          items={allAssessmentTracks}
          className="scorecard-track-strip"
          active={track}
          onSelect={onTrack}
          label="Assessment track"
        />
      )}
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
          {attempt ? (
            <div className="scorecard-active-status">
              <h3>{stageLabel}</h3>
              <p role="timer" aria-label="Time remaining">
                {remaining}s remaining
              </p>
            </div>
          ) : (
            <h3>{betweenChecks ? "First check complete" : stageLabel}</h3>
          )}
          {!attempt ? (
            <>
              {next.number === 1 && (
                <p>
                  {betweenChecks &&
                    (defense
                      ? "Practise both Anand defensive lessons, or continue directly to the second check. "
                      : "Practise the Capablanca rook endings, or continue directly to the second check. ")}
                  Play your first move in {pairs.length} fresh positions. You
                  have 90 seconds per position. Answers stay hidden until both
                  checks are complete.
                </p>
              )}
              {betweenChecks && defense && (
                <p role="status">
                  {coachHistoryError ? (
                    <>
                      Could not read coach progress.{" "}
                      <ActionButton onClick={() => void loadCoach()}>
                        Retry
                      </ActionButton>
                    </>
                  ) : coachEvidence ? (
                    `${solvedCount}/${defenseCoachPoints.length} coached positions solved since the first check.`
                  ) : (
                    "Loading coach progress…"
                  )}
                </p>
              )}
              <ActionGroup
                className="scorecard-assessment-actions"
                aria-label="Assessment actions"
              >
                {betweenChecks &&
                  (defense ? (
                    <ActionButton
                      variant={coachComplete ? "secondary" : "primary"}
                      onClick={() => onDefenseTrain(nextCoach.gameId)}
                    >
                      {coachComplete
                        ? "Practise again"
                        : `Practise ${nextCoach.label}`}
                    </ActionButton>
                  ) : (
                    <ActionButton variant="primary" onClick={onTrain}>
                      Practise rook endings
                    </ActionButton>
                  ))}
                <ActionButton
                  variant={
                    betweenChecks && !(defense && coachComplete)
                      ? "secondary"
                      : "primary"
                  }
                  disabled={
                    busy ||
                    (betweenChecks &&
                      defense &&
                      !coachEvidence &&
                      !coachHistoryError)
                  }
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
                      : defense && coachComplete
                        ? "Start second check"
                        : defense && solvedCount > 0
                          ? "Start second check with partial practice"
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
                {result.correct}/{pairs.length} met the objective ·{" "}
                {result.timeouts}{" "}
                {result.timeouts === 1 ? "timeout" : "timeouts"} ·{" "}
                {Math.round(result.time / 1000)}s total
              </p>
            );
          })}
          {defense && (
            <p role="status">
              {coachHistoryError
                ? "Coaching history unavailable. No coached comparison verified."
                : coachEvidence
                  ? `${solvedCount}/${defenseCoachPoints.length} coaching positions solved between checks; ${coachEvidence.filter((p) => p.unassisted).length} solved without a hint on at least one attempt.${coachComplete ? "" : " Coaching practice was incomplete."}`
                  : "Loading coach progress…"}
            </p>
          )}
          <p className="muted">{definition.limitation}</p>
          <NextActivity
            label={
              defense
                ? "Practise Anand defense"
                : "Practise a championship ending"
            }
            onClick={
              defense
                ? () => onDefenseTrain(defenseCoachPoints[0].gameId)
                : onTrain
            }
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
                    {q.source && (
                      <>
                        {" "}
                        <a href={q.source} target="_blank" rel="noreferrer">
                          Source game
                        </a>{" "}
                        ·{" "}
                        <a
                          href="https://creativecommons.org/licenses/by-sa/4.0/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          CC BY-SA 4.0
                        </a>
                        .
                      </>
                    )}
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

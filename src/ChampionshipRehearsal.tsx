import { useEffect, useRef, useState } from "react";
import type { buildChampionshipPack } from "./championshipPack";
import { BlindDecision } from "./BlindDecision";
import { LearnBoardControls, LearnBoardPanel } from "./LearnBoardActions";
import { StudyBoard } from "./StudyBoard";
import { ActionButton, ActionGroup, StatusBanner } from "./uiPrimitives";
import {
  beginRehearsal,
  commitRehearsalDecision,
  isRehearsalPack,
  loadRehearsal,
  rehearsalPositions,
  rehearsalSummary,
  saveRehearsal,
  startRehearsalDecision,
  type RehearsalRecord,
  type RehearsalPackId,
} from "./championshipRehearsalModel";

type Pack = ReturnType<typeof buildChampionshipPack>;
type PendingWrite = { before: RehearsalRecord; after: RehearsalRecord };

export function ChampionshipRehearsal({
  pack,
  visible,
  onBack,
  onReviewGame,
}: {
  pack: Pack;
  visible: boolean;
  onBack: () => void;
  onReviewGame: (pgn: string, ply: number) => void;
}) {
  if (!isRehearsalPack(pack.id))
    return <StatusBanner>Rehearsal is unavailable for this game.</StatusBanner>;
  return (
    <RehearsalSession
      pack={pack}
      packId={pack.id}
      visible={visible}
      onBack={onBack}
      onReviewGame={onReviewGame}
    />
  );
}

function RehearsalSession({
  pack,
  packId,
  visible,
  onBack,
  onReviewGame,
}: {
  pack: Pack;
  packId: RehearsalPackId;
  visible: boolean;
  onBack: () => void;
  onReviewGame: (pgn: string, ply: number) => void;
}) {
  const [record, setRecord] = useState<RehearsalRecord | null>(null);
  const [error, setError] = useState("");
  const [resultIndex, setResultIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [discard, setDiscard] = useState(false);
  const pending = useRef<PendingWrite | null>(null);
  const current = useRef<RehearsalRecord | null>(null);
  const compatible =
    rehearsalPositions(packId).every(
      (p, i) =>
        p.id === pack.checkpoints[i]?.id &&
        p.fen === pack.checkpoints[i]?.fen &&
        p.uci === pack.checkpoints[i]?.uci,
    ) && rehearsalPositions(packId).length === pack.checkpoints.length;

  function read() {
    pending.current = null;
    try {
      const saved = loadRehearsal(localStorage, packId);
      current.current = saved;
      setRecord(saved);
      setError("");
      setDiscard(false);
      setResultIndex(0);
    } catch {
      current.current = null;
      setRecord(null);
      setError(
        "Could not read saved rehearsal history. Your data was not changed.",
      );
    }
  }
  useEffect(read, [packId]);

  function persist(write: PendingWrite) {
    try {
      const saved = saveRehearsal(
        localStorage,
        packId,
        write.before,
        write.after,
      );
      current.current = saved;
      setRecord(saved);
      setError("");
      setDiscard(false);
      setResultIndex(0);
      pending.current = null;
      window.scrollTo(0, 0);
    } catch {
      setError(
        "Could not save this decision. Retry, or reload the saved rehearsal.",
      );
    }
  }
  function change(fn: (saved: RehearsalRecord) => RehearsalRecord) {
    const before = current.current;
    if (!before || pending.current) return;
    try {
      const after = fn(before);
      pending.current = { before, after };
      persist(pending.current);
    } catch {
      setError(
        "This action could not be recorded. Reload saved progress to continue.",
      );
    }
  }
  if (!compatible)
    return (
      <StatusBanner tone="alert">
        Rehearsal positions do not match the source game.
      </StatusBanner>
    );
  if (error)
    return (
      <>
        <StatusBanner tone="alert">{error}</StatusBanner>
        <ActionGroup aria-label="Rehearsal recovery">
          {pending.current && (
            <ActionButton
              variant="primary"
              onClick={() => persist(pending.current!)}
            >
              Retry save
            </ActionButton>
          )}
          <ActionButton onClick={read}>
            {pending.current
              ? "Discard unsaved change and reload"
              : "Reload saved rehearsal"}
          </ActionButton>
        </ActionGroup>
      </>
    );
  if (!record) return <p role="status">Loading rehearsal…</p>;
  if (!visible) return null;
  const active = record.active;
  const total = pack.checkpoints.length;

  if (active) {
    const index = active.answers.length;
    const point = pack.checkpoints[index];
    if (active.startedAt !== null && active.startedAt > Date.now()) {
      return (
        <>
          <StatusBanner tone="alert">
            The device clock moved backwards. Discard this unfinished run or
            correct the clock, then reopen the rehearsal. Your last completed
            result is unchanged.
          </StatusBanner>
          <ActionGroup aria-label="Clock recovery">
            <ActionButton onClick={() => setDiscard(true)}>
              Discard rehearsal
            </ActionButton>
            {discard && (
              <ActionButton
                onClick={() => change((saved) => ({ ...saved, active: null }))}
              >
                Discard unfinished rehearsal
              </ActionButton>
            )}
          </ActionGroup>
        </>
      );
    }
    if (active.startedAt !== null && visible) {
      const deadline = active.startedAt + active.duration;
      return (
        <>
          <p className="muted">
            Decision {index + 1} of {total} · {point.phase}
          </p>
          <BlindDecision
            key={point.id}
            fen={point.fen}
            black={point.recorded.color === "b"}
            deadline={deadline}
            submit={(uci) => {
              const saved = current.current?.active;
              if (
                !saved ||
                saved.startedAt !== active.startedAt ||
                saved.answers.length !== index
              )
                return;
              change((record) =>
                commitRehearsalDecision(
                  packId,
                  record,
                  Date.now(),
                  uci ?? null,
                ),
              );
            }}
            cancel={onBack}
            prompt="Commit one legal move. Answers stay hidden until the end."
            cancelLabel="Leave rehearsal"
          />
          <p className="muted">This decision’s clock continues while away.</p>
        </>
      );
    }
    return (
      <>
        <div className="learn-training-copy">
          <h3>
            {point.phase} · Decision {index + 1} of {total}
          </h3>
          <p>
            {index ? "Previous decision saved. " : ""}The next position follows
            the recorded game, not your previous move.
          </p>
          <small>
            {active.duration / 1000} seconds per decision. The board appears
            when you start.
          </small>
        </div>
        <ActionGroup aria-label="Rehearsal actions">
          <ActionButton
            variant="primary"
            onClick={() =>
              change((saved) => startRehearsalDecision(saved, Date.now()))
            }
          >
            Start decision {index + 1}
          </ActionButton>
          <ActionButton onClick={() => setDiscard(true)}>
            Discard rehearsal
          </ActionButton>
        </ActionGroup>
        {discard && (
          <>
            <StatusBanner tone="alert">
              Discard this unfinished rehearsal? Your last completed result and
              study progress stay saved.
            </StatusBanner>
            <ActionGroup aria-label="Confirm discard rehearsal">
              <ActionButton
                onClick={() => change((saved) => ({ ...saved, active: null }))}
              >
                Discard unfinished rehearsal
              </ActionButton>
              <ActionButton onClick={() => setDiscard(false)}>
                Keep rehearsal
              </ActionButton>
            </ActionGroup>
          </>
        )}
      </>
    );
  }
  const summary = record.last && rehearsalSummary(packId, record.last);
  const point = pack.checkpoints[resultIndex];
  const answer = summary?.answers[resultIndex];
  return (
    <>
      {summary && answer && (
        <>
          <div className="learn-training-copy">
            <h3>Last completed rehearsal</h3>
            <p>
              {summary.matches} recorded matches · {summary.different} different
              {summary.different === 1 ? " legal move" : " legal moves"} ·{" "}
              {summary.timeouts}
              {summary.timeouts === 1 ? " timeout" : " timeouts"}
            </p>
            <h3>
              {point.phase} · {point.title}
            </h3>
            <p>
              Your move: {answer.san ?? "Time expired"} · Game move:{" "}
              {point.recorded.san}
            </p>
            <small>
              {(answer.elapsedMs / 1000).toFixed(1)} s ·{" "}
              {record.last!.duration / 1000} s limit
            </small>
          </div>
          <LearnBoardPanel expandable>
            <StudyBoard
              label="Rehearsal result board"
              fen={point.fen}
              flipped={(point.recorded.color === "b") !== flipped}
            />
            <LearnBoardControls
              flipped={(point.recorded.color === "b") !== flipped}
              onFlip={() => setFlipped(!flipped)}
              onReview={() => onReviewGame(pack.source.pgn, point.ply)}
              navigation={{
                index: resultIndex,
                last: total - 1,
                unit: "position",
                labels: pack.checkpoints.map((p) => p.recorded.san),
                onNavigate: setResultIndex,
              }}
            />
          </LearnBoardPanel>
          <StatusBanner>{point.explanation}</StatusBanner>
          <p className="muted">
            A different move is not necessarily worse. This is a comparison with
            the recorded game, not engine accuracy or proof of improvement.
          </p>
          <p className="muted">
            Return to study or play the position against Stockfish to explore
            alternatives. Use the training scorecard for separate fresh-position
            checks.
          </p>
        </>
      )}
      <div className="learn-training-copy">
        <h3>{summary ? "Repeat rehearsal" : "Timed rehearsal"}</h3>
        <p>
          Work through all {total} decisions in game order. One move each, no
          clues or feedback until the end.
        </p>
        <p className="muted">
          The next board follows the original game. This is a rehearsal, not a
          continuous match or a fresh-position rating test.
        </p>
      </div>
      <ActionGroup aria-label="Start rehearsal">
        <ActionButton
          variant="primary"
          onClick={() => change((saved) => beginRehearsal(saved, 90_000))}
        >
          Start 90-sec rehearsal
        </ActionButton>
        <ActionButton
          onClick={() => change((saved) => beginRehearsal(saved, 180_000))}
        >
          Start 3-min rehearsal
        </ActionButton>
      </ActionGroup>
    </>
  );
}

import { useState } from "react";
import { Chess } from "chess.js";
import { usePortraitPhone } from "./usePortraitPhone";
import { LearnHeading } from "./LearnHeading";
import { LessonPicker, NextActivity } from "./LessonPicker";
import { LearnExerciseActions } from "./LearnBoardActions";
import { TimedStudyBoard } from "./TimedStudyBoard";
import { MoveGradeIcon } from "./MoveGradeIcon";
import { usePreference } from "./preferences";
import {
  advancedTactics,
  advancedTacticsProgressKey,
  isAdvancedTacticsProgress,
  solvesAdvancedTactic,
  tacticCategories,
  type AdvancedTactic,
  type TacticCategory,
} from "./brilliancyPack";
import type { PlayHandoff } from "./PlayGame";
import { ActionButton, StatusBanner, TabStrip } from "./uiPrimitives";

export function AdvancedTactics({
  selected,
  onSelect,
  onPlay,
}: {
  selected: string | null;
  onSelect: (id: string | null) => void;
  onPlay?: (handoff: PlayHandoff) => void;
}) {
  const portrait = usePortraitPhone();
  const [category, setCategory] = useState<"all" | TacticCategory>("all");
  const [saveError, setSaveError] = useState("");
  const [completed, setCompleted] = usePreference<string[]>(
    advancedTacticsProgressKey,
    [],
    isAdvancedTacticsProgress,
    setSaveError,
  );
  const [step, setStep] = useState(0);
  const [fen, setFen] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");

  const filtered =
    category === "all"
      ? advancedTactics
      : advancedTactics.filter((t) => t.category === category);

  const tactic = selected
    ? advancedTactics.find((t) => t.id === selected)
    : undefined;

  function openChallenge(next: AdvancedTactic) {
    setStep(0);
    setFen(next.fen);
    setHintLevel(0);
    setRevealed(false);
    setMessage("");
    onSelect(next.id);
  }

  if (!tactic) {
    return (
      <section
        className="learning-card advanced-tactics-card"
        aria-labelledby="advanced-tactics-title"
      >
        <div className="practice-queue-heading">
          <h2 id="advanced-tactics-title">
            Advanced tactics &amp; Brilliant moves
          </h2>
          <small className="muted">
            {completed.length}/{advancedTactics.length} solved
          </small>
        </div>
        <p className="muted">
          Calculate multi-move sacrifices, quiet killer moves, and defensive
          brilliancies.
        </p>
        <TabStrip
          label="Advanced tactics category"
          active={category}
          items={[...tacticCategories]}
          onSelect={setCategory}
        />
        <div className="master-games-list">
          {filtered.map((item) => (
            <button
              type="button"
              key={item.id}
              className="master-game-row"
              onClick={() => openChallenge(item)}
            >
              <span className="master-game-row-text">
                <strong>
                  {item.title}
                  {completed.includes(item.id) ? " ✓" : ""}
                </strong>
                <small>
                  {item.tier} · {item.motif}
                </small>
              </span>
              <span className="master-game-chevron" aria-hidden="true">
                ›
              </span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const activeFen = fen || tactic.fen;
  const line = [tactic.answer, ...(tactic.continuation ?? [])];
  const finished = revealed || step >= line.length;
  const turn = new Chess(tactic.fen).turn();
  const visiblePool = filtered.some((t) => t.id === tactic.id)
    ? filtered
    : advancedTactics;
  const currentIdx = visiblePool.findIndex((t) => t.id === tactic.id);
  const allIdx = advancedTactics.findIndex((t) => t.id === tactic.id);
  const nextChallenge =
    [
      ...advancedTactics.slice(allIdx + 1),
      ...advancedTactics.slice(0, allIdx),
    ].find((t) => !completed.includes(t.id)) ??
    advancedTactics[(allIdx + 1) % advancedTactics.length];

  return (
    <section className="learning-card learn-board-panel">
      <LearnHeading
        title="Brilliancy & tactics"
        back="Back to practice list"
        onBack={() => onSelect(null)}
      />
      <div className="endgame-toolbar">
        <LessonPicker
          title="Choose brilliancy challenge"
          value={tactic.id}
          options={visiblePool.map((t) => ({
            id: t.id,
            title: t.title,
            detail: `${t.tier} · ${t.motif}`,
            completed: completed.includes(t.id),
          }))}
          onSelect={(nextId) => {
            const chosen = advancedTactics.find((t) => t.id === nextId);
            if (chosen) openChallenge(chosen);
          }}
        />
        <span>
          {currentIdx + 1}/{visiblePool.length}
        </span>
      </div>
      {!portrait && <p>{tactic.prompt}</p>}
      <p className="learn-turn">
        {turn === "w" ? "White" : "Black"} to move · {tactic.tier}
        {completed.includes(tactic.id) ? " · Solved ✓" : ""}
      </p>
      <TimedStudyBoard
        key={`tactic-${tactic.id}`}
        label="Brilliancy challenge board"
        navigation={{
          index: currentIdx,
          last: visiblePool.length - 1,
          unit: "lesson",
          onNavigate: (index) => openChallenge(visiblePool[index]),
        }}
        finished={finished}
        fen={activeFen}
        flipped={turn === "b"}
        onMove={
          finished
            ? undefined
            : (move) => {
                const ok =
                  step === 0
                    ? solvesAdvancedTactic(tactic, move)
                    : line[step] === move;
                if (!ok) {
                  const refutation =
                    step === 0 ? tactic.refutations?.[move] : undefined;
                  setMessage(
                    refutation ??
                      "Not the sharpest continuation. Check the opponent’s forcing defences or use a hint.",
                  );
                  return;
                }
                const board = new Chess(activeFen);
                board.move({
                  from: move.slice(0, 2),
                  to: move.slice(2, 4),
                  promotion: move[4],
                });
                if (line[step + 1]) {
                  const reply = line[step + 1];
                  board.move({
                    from: reply.slice(0, 2),
                    to: reply.slice(2, 4),
                    promotion: reply[4],
                  });
                }
                setFen(board.fen());
                const nextStep = Math.min(step + 2, line.length);
                setStep(nextStep);
                if (nextStep === line.length) {
                  setMessage(`Brilliant! ${tactic.explanation}`);
                  if (!revealed && !completed.includes(tactic.id)) {
                    setCompleted([...new Set([...completed, tactic.id])]);
                  }
                } else {
                  setMessage(
                    "Opponent replied—find the follow-up move to finish the combination.",
                  );
                }
              }
        }
      />
      {finished && !revealed && (
        <div className="badge coach-grade brilliant">
          <MoveGradeIcon grade="Brilliant" /> Brilliant
        </div>
      )}
      {saveError && <StatusBanner tone="alert">{saveError}</StatusBanner>}
      {message && <StatusBanner>{message}</StatusBanner>}
      {portrait && (
        <details
          key={`tactic-prompt-${tactic.id}`}
          className="learn-disclosure"
        >
          <summary>Lesson idea</summary>
          <p>{tactic.prompt}</p>
        </details>
      )}
      {hintLevel > 0 && !finished && (
        <p>{tactic.hints[Math.min(hintLevel, 3) - 1]}</p>
      )}
      {finished && (
        <NextActivity
          label={nextChallenge.title}
          onClick={() => openChallenge(nextChallenge)}
        />
      )}
      <LearnExerciseActions label="Brilliancy challenge actions">
        <ActionButton
          disabled={finished || hintLevel >= 3}
          onClick={() => setHintLevel((h) => Math.min(3, h + 1))}
        >
          {hintLevel === 0 ? "Hint" : `Hint (${hintLevel}/3)`}
        </ActionButton>
        <ActionButton
          disabled={finished}
          onClick={() => {
            const board = new Chess(tactic.fen);
            for (const uci of line) {
              board.move({
                from: uci.slice(0, 2),
                to: uci.slice(2, 4),
                promotion: uci[4],
              });
            }
            setFen(board.fen());
            setRevealed(true);
            setMessage(tactic.explanation);
          }}
        >
          Reveal brilliant move
        </ActionButton>
        <ActionButton
          onClick={() => {
            setStep(0);
            setFen(tactic.fen);
            setHintLevel(0);
            setRevealed(false);
            setMessage("");
          }}
        >
          Restart
        </ActionButton>
        {onPlay && (
          <ActionButton
            disabled={new Chess(activeFen).isGameOver()}
            onClick={() =>
              onPlay({
                fen: activeFen,
                preferredSide: turn,
                sessionType: "position-practice",
              })
            }
          >
            Play vs Stockfish
          </ActionButton>
        )}
      </LearnExerciseActions>
    </section>
  );
}

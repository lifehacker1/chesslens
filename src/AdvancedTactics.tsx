import { useState } from "react";
import { Chess } from "chess.js";
import { usePortraitPhone } from "./usePortraitPhone";
import { LearnHeading } from "./LearnHeading";
import { LessonList, useLessonNavigation, NextActivity } from "./LessonList";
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

function challengeTitle(tactic: AdvancedTactic) {
  // The catalogue suffix contains the winning move.
  return tactic.title.split(" · ")[0];
}

export function AdvancedTactics({
  visible,
  onBack,
  onPlay,
}: {
  visible: boolean;
  onBack: () => void;
  onPlay?: (handoff: PlayHandoff) => void;
}) {
  const navigation = useLessonNavigation(visible, undefined, 4);
  const [selected, setSelected] = useState(advancedTactics[0].id);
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

  const tactic = advancedTactics.find((t) => t.id === selected)!;
  function openChallenge(next: AdvancedTactic) {
    setStep(0);
    setFen(next.fen);
    setHintLevel(0);
    setRevealed(false);
    setMessage("");
    setSelected(next.id);
  }

  if (!navigation.studying)
    return (
      <LessonList
        title="Advanced tactics"
        back="Back to practice list"
        onBack={onBack}
        progress={`${completed.length} of ${advancedTactics.length} solved`}
        options={filtered.map((item) => ({
          id: item.id,
          title: challengeTitle(item),
          detail: item.tier + " · " + item.motif,
          completed: completed.includes(item.id),
        }))}
        onSelect={(id) => {
          if (selected !== id || !fen)
            openChallenge(filtered.find((item) => item.id === id)!);
          navigation.open(id);
        }}
      >
        <TabStrip
          label="Advanced tactics category"
          className="lesson-filters"
          active={category}
          items={tacticCategories}
          onSelect={setCategory}
        />
        {saveError && <StatusBanner tone="alert">{saveError}</StatusBanner>}
      </LessonList>
    );

  const activeFen = fen || tactic.fen;
  const line = [tactic.answer, ...(tactic.continuation ?? [])];
  const finished = revealed || step >= line.length;
  const turn = new Chess(tactic.fen).turn();
  const currentIdx = filtered.findIndex((t) => t.id === selected);
  const nextChallenge =
    [...filtered.slice(currentIdx + 1), ...filtered.slice(0, currentIdx)].find(
      (t) => !completed.includes(t.id),
    ) ?? filtered[(currentIdx + 1) % filtered.length];
  return (
    <>
      <LearnHeading
        title={challengeTitle(tactic)}
        back="Back to Advanced tactics"
        onBack={navigation.back}
        detail={`${currentIdx + 1}/${filtered.length}`}
      />
      <section className="learning-card learn-board-panel classroom-board">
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
            last: filtered.length - 1,
            unit: "lesson",
            onNavigate: (index) => openChallenge(filtered[index]),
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
            label={challengeTitle(nextChallenge)}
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
    </>
  );
}

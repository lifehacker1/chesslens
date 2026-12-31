import { useRef, useState } from "react";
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
  advancedTacticLine,
  advancedTacticRefutation,
  applyTacticRefutation,
  tacticCategories,
  type AdvancedTactic,
  type TacticCategory,
} from "./brilliancyPack";
import {
  advancedTacticsProgressKey,
  isAdvancedTacticsProgress,
  promotionTacticsProgressKey,
  isPromotionTacticsProgress,
  isPromotionTactic,
} from "./tacticProgress";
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
  const [legacyCompleted, setLegacyCompleted] = usePreference<string[]>(
    advancedTacticsProgressKey,
    [],
    isAdvancedTacticsProgress,
    setSaveError,
  );
  const [promotionCompleted, setPromotionCompleted] = usePreference<string[]>(
    promotionTacticsProgressKey,
    [],
    isPromotionTacticsProgress,
    setSaveError,
  );
  const completed = [...new Set([...legacyCompleted, ...promotionCompleted])];
  const [step, setStep] = useState(0);
  const [defence, setDefence] = useState(0);
  const restartRef = useRef<HTMLButtonElement>(null);
  const [rootMove, setRootMove] = useState<string>();
  const [refuted, setRefuted] = useState(false);
  const [fen, setFen] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");

  const filtered =
    category === "all"
      ? advancedTactics
      : advancedTactics.filter((t) => t.category === category);

  const tactic = advancedTactics.find((t) => t.id === selected)!;
  function openChallenge(next: AdvancedTactic, nextDefence = 0) {
    setStep(0);
    setDefence(nextDefence);
    setRootMove(undefined);
    setRefuted(false);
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
  const line = advancedTacticLine(tactic, rootMove, defence)!;
  const finished = revealed || step >= line.moves.length;
  const turn = new Chess(tactic.fen).turn();
  const position = new Chess(activeFen);
  const turnLabel = position.isCheckmate()
    ? "Checkmate"
    : position.isStalemate()
      ? "Stalemate"
      : position.isInsufficientMaterial()
        ? "Draw · insufficient material"
        : position.turn() === "w"
          ? "White to move"
          : "Black to move";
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
          {turnLabel} · {tactic.tier}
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
            finished || refuted
              ? undefined
              : (move) => {
                  const chosen =
                    step === 0
                      ? advancedTacticLine(tactic, move, defence)
                      : line;
                  const board = new Chess(activeFen);
                  try {
                    board.move(move);
                  } catch {
                    return;
                  }
                  const finalMate =
                    step > 0 &&
                    tactic.goal === "mate" &&
                    step === line.moves.length - 1 &&
                    board.isCheckmate();
                  if (
                    !chosen ||
                    (step > 0 && chosen.moves[step] !== move && !finalMate)
                  ) {
                    const refutation = advancedTacticRefutation(
                      tactic,
                      activeFen,
                      move,
                    );
                    if (
                      refutation &&
                      applyTacticRefutation(board, refutation)
                    ) {
                      setFen(board.fen());
                      setRefuted(true);
                      setMessage(refutation.explanation);
                    } else {
                      setMessage(
                        "That is not the verified lesson line. Try another move or use a hint.",
                      );
                    }
                    return;
                  }
                  if (step === 0) setRootMove(move);
                  const reply = chosen.moves[step + 1];
                  if (reply) board.move(reply);
                  setFen(board.fen());
                  const nextStep = Math.min(step + 2, chosen.moves.length);
                  setStep(nextStep);
                  if (tactic.defences?.length) setHintLevel(0);
                  if (nextStep === chosen.moves.length) {
                    setMessage(
                      `${tactic.completionLabel ?? "Brilliant"}! ${chosen.explanation}`,
                    );
                    if (!revealed && !completed.includes(tactic.id)) {
                      if (isPromotionTactic(tactic.id))
                        setPromotionCompleted([
                          ...promotionCompleted,
                          tactic.id,
                        ]);
                      else
                        setLegacyCompleted([
                          ...new Set([...legacyCompleted, tactic.id]),
                        ]);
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
          <div
            className={
              tactic.completionLabel
                ? "badge coach-grade"
                : "badge coach-grade brilliant"
            }
          >
            {!tactic.completionLabel && <MoveGradeIcon grade="Brilliant" />}
            {tactic.completionLabel ?? "Brilliant"}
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
        {hintLevel > 0 && !finished && !refuted && (
          <p>
            {tactic.defences?.length && (defence > 0 || step > 0)
              ? hintLevel === 3
                ? new Chess(activeFen).move(line.moves[step]).san
                : step === 0
                  ? tactic.hints[hintLevel - 1]
                  : hintLevel === 1
                    ? "Recalculate after the actual reply. Look for forcing checks."
                    : "Coordinate the rook and bishop; do not let the king escape."
              : rootMove && rootMove !== tactic.answer
                ? hintLevel < 3
                  ? "Find the mating move after Black’s reply."
                  : new Chess(activeFen).move(line.moves[step]).san
                : tactic.hints[Math.min(hintLevel, 3) - 1]}
          </p>
        )}
        {finished && (
          <NextActivity
            label={challengeTitle(nextChallenge)}
            onClick={() => openChallenge(nextChallenge)}
          />
        )}
        <LearnExerciseActions label="Brilliancy challenge actions">
          <ActionButton
            disabled={finished || refuted || hintLevel >= 3}
            onClick={() => setHintLevel((h) => Math.min(3, h + 1))}
          >
            {hintLevel === 0 ? "Hint" : `Hint (${hintLevel}/3)`}
          </ActionButton>
          <ActionButton
            disabled={finished}
            onClick={() => {
              const board = new Chess(tactic.fen);
              const model = advancedTacticLine(tactic, undefined, defence)!;
              for (const uci of model.moves) {
                board.move({
                  from: uci.slice(0, 2),
                  to: uci.slice(2, 4),
                  promotion: uci[4],
                });
              }
              setFen(board.fen());
              setRefuted(false);
              setRevealed(true);
              setMessage(model.explanation);
            }}
          >
            Reveal brilliant move
          </ActionButton>
          <ActionButton
            ref={restartRef}
            onClick={() => {
              setStep(0);
              setRootMove(undefined);
              setRefuted(false);
              setFen(tactic.fen);
              setHintLevel(0);
              setRevealed(false);
              setMessage("");
            }}
          >
            {refuted ? "Try again" : "Restart"}
          </ActionButton>
          {finished && !!tactic.defences?.length && (
            <ActionButton
              onClick={() => {
                openChallenge(
                  tactic,
                  (defence + 1) % (tactic.defences!.length + 1),
                );
                restartRef.current?.focus({ preventScroll: true });
              }}
            >
              Practise another defence
            </ActionButton>
          )}
          {onPlay && (
            <ActionButton
              disabled={refuted || new Chess(activeFen).isGameOver()}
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

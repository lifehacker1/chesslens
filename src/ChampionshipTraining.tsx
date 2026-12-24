import { useEffect, useMemo, useState } from "react";
import {
  buildChampionshipPack,
  championshipPacks,
  isChampionshipId,
  trainingPhases,
  type TrainingPhase,
} from "./championshipPack";
import { useHistoryBack } from "./appHistory";
import { LessonPicker, NextActivity } from "./LessonPicker";
import { MasterGameReplay, moveLabel } from "./MasterGameReplay";
import { LearnLessonFrame } from "./LearnLessonFrame";
import {
  LearnBoardControls,
  LearnBoardPanel,
  LearnExerciseActions,
} from "./LearnBoardActions";
import type { PlayHandoff } from "./PlayGame";
import { usePreference } from "./preferences";
import { StudyBoard } from "./StudyBoard";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  TabStrip,
} from "./uiPrimitives";

type Pack = ReturnType<typeof buildChampionshipPack>;
type Checkpoint = Pack["checkpoints"][number];
type Restore = { packId: string; checkpointId: string };
type Progress = { active: string; solved: string[] };

export const championshipTrainingTitle = "Championship training";

export function ChampionshipTraining({
  onBack,
  onReviewGame,
  onPlay,
  restore,
  onRestoreHandled,
  onScorecard,
}: {
  onBack: () => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onPlay: (request: PlayHandoff) => void;
  restore?: Restore;
  onRestoreHandled: () => void;
  onScorecard: () => void;
}) {
  const [saveError, setSaveError] = useState("");
  const [selected, select] = usePreference(
    "chesslens-championship-pack-v1",
    championshipPacks[0].id,
    isChampionshipId,
    setSaveError,
  );
  const activeId = isChampionshipId(restore?.packId)
    ? restore.packId
    : selected;
  useEffect(() => {
    if (activeId !== selected) select(activeId);
  }, [activeId, selected, select]);
  const pack = useMemo(() => {
    try {
      return buildChampionshipPack(activeId);
    } catch {
      return null;
    }
  }, [activeId]);
  return (
    <LearnLessonFrame
      title={championshipTrainingTitle}
      heading={pack?.title ?? championshipTrainingTitle}
      picker={
        <LessonPicker
          title="Choose championship game"
          value={activeId}
          onSelect={select}
          options={championshipPacks.map((p) => ({
            id: p.id,
            title: p.title,
            detail: p.match + " · " + p.checkpoints.length + " positions",
          }))}
        />
      }
      onBack={onBack}
    >
      {pack ? (
        <TrainingLesson
          key={pack.id}
          pack={pack}
          nextGame={() => {
            const next =
              championshipPacks[
                championshipPacks.findIndex((p) => p.id === pack.id) + 1
              ];
            if (next) select(next.id);
            else onScorecard();
          }}
          onReviewGame={onReviewGame}
          onPlay={onPlay}
          restore={restore}
          onRestoreHandled={onRestoreHandled}
        />
      ) : (
        <StatusBanner tone="alert">
          This training pack could not be loaded. You can return to Learn and
          try again.
        </StatusBanner>
      )}
      {saveError && <StatusBanner tone="alert">{saveError}</StatusBanner>}
      <ActionGroup
        className="board-controls board-action-row"
        aria-label="Training scorecard access"
      >
        <ActionButton onClick={onScorecard}>
          Open training scorecard
        </ActionButton>
      </ActionGroup>
    </LearnLessonFrame>
  );
}

function TrainingLesson({
  pack,
  nextGame,
  onReviewGame,
  onPlay,
  restore,
  onRestoreHandled,
}: {
  pack: Pack;
  nextGame: () => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onPlay: (request: PlayHandoff) => void;
  restore?: Restore;
  onRestoreHandled: () => void;
}) {
  const [error, setError] = useState("");
  const [progress, setProgress] = usePreference<Progress>(
    "chesslens-training-" + pack.id,
    {
      active: pack.checkpoints.find((p) => p.phase === "Middlegame")!.id,
      solved: [],
    },
    (value): value is Progress => {
      const entry = value as Progress | null;
      const known = (id: string) => pack.checkpoints.some((p) => p.id === id);
      return (
        !!entry &&
        known(entry.active) &&
        Array.isArray(entry.solved) &&
        entry.solved.length <= pack.checkpoints.length &&
        new Set(entry.solved).size === entry.solved.length &&
        entry.solved.every(known)
      );
    },
    () => setError("Progress could not be saved on this device."),
  );
  const [replay, setReplay] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [flipped, setFlipped] = useState(false);
  const index = pack.checkpoints.findIndex((p) => p.id === progress.active);
  const point = pack.checkpoints[index];
  const inPhase = pack.checkpoints.filter((p) => p.phase === point.phase);
  const after = point.recorded.after;
  const reviewPly = point.ply + (shown ? 1 : 0);
  function open(next: Checkpoint) {
    setError("");
    setFeedback("");
    setShown(false);
    setProgress({ ...progress, active: next.id });
  }
  useEffect(() => {
    if (!restore) return;
    if (
      restore.packId === pack.id &&
      pack.checkpoints.some((p) => p.id === restore.checkpointId)
    ) {
      setReplay(null);
      setProgress({ ...progress, active: restore.checkpointId });
      setShown(false);
      setFeedback("");
    }
    onRestoreHandled();
  }, [restore, pack, progress, setProgress, onRestoreHandled]);
  function selectPhase(phase: TrainingPhase) {
    const first = pack.checkpoints.find((p) => p.phase === phase);
    if (phase !== point.phase && first) {
      open(first);
      window.scrollTo(0, 0);
    }
  }
  function attempt(uci: string) {
    if (uci !== point.uci) {
      setFeedback(
        "That’s a legal move, but not the one played. Try again or show the game move.",
      );
      return;
    }
    setError("");
    setFeedback("");
    setShown(true);
    if (!progress.solved.includes(point.id))
      setProgress({ ...progress, solved: [...progress.solved, point.id] });
  }
  useHistoryBack(replay !== null, () => setReplay(null), 4);
  const remaining = [
    ...pack.checkpoints.slice(index + 1),
    ...pack.checkpoints.slice(0, index),
  ].find((p) => !progress.solved.includes(p.id));
  if (replay !== null)
    return (
      <>
        <ActionButton onClick={() => setReplay(null)}>
          Back to training
        </ActionButton>
        <MasterGameReplay
          {...pack.game}
          label="Championship replay board"
          ply={replay}
          onPly={setReplay}
          onReview={() => onReviewGame(pack.source.pgn, replay)}
          keyPositions={pack.checkpoints.map((p) => ({
            index: p.ply,
            label: p.title,
          }))}
        />
        {replay === pack.game.moves.length && (
          <NextActivity
            label="Train the key positions"
            onClick={() => setReplay(null)}
          />
        )}
      </>
    );
  return (
    <>
      <div className="learn-training-copy">
        <h3>{point.title}</h3>
        <p>{point.prompt}</p>
        <p className="muted">
          {point.recorded.color === "b" ? "Black" : "White"} to move
        </p>
      </div>
      <LearnBoardPanel expandable>
        <StudyBoard
          label="Championship training board"
          fen={shown ? after : point.fen}
          last={shown ? point.recorded : undefined}
          flipped={(point.recorded.color === "b") !== flipped}
          onMove={shown ? undefined : attempt}
        />
        <LearnBoardControls
          flipped={(point.recorded.color === "b") !== flipped}
          onFlip={() => setFlipped(!flipped)}
          onReview={() => onReviewGame(pack.source.pgn, reviewPly)}
          navigation={{
            index,
            last: pack.checkpoints.length - 1,
            unit: "position",
            labels: pack.checkpoints.map((p) =>
              (p === point ? shown : progress.solved.includes(p.id))
                ? moveLabel(p.recorded)
                : `${Math.floor(p.ply / 2) + 1}${p.ply % 2 ? "…" : "."} ?`,
            ),
            onNavigate: (next) => open(pack.checkpoints[next]),
          }}
        />
      </LearnBoardPanel>
      <LearnExerciseActions label="Training actions">
        {!shown ? (
          <ActionButton
            onClick={() => {
              setFeedback("");
              setShown(true);
            }}
          >
            Show game move
          </ActionButton>
        ) : (
          <ActionButton onClick={() => setShown(false)}>
            Retry position
          </ActionButton>
        )}
        <ActionButton
          variant="primary"
          onClick={() =>
            onPlay({
              fen: point.fen,
              sessionType: "position-practice",
              initialTimeControl: "fifteen-ten",
              priorFen: pack.game.fens[0],
              priorMoves: pack.game.moves
                .slice(0, point.ply)
                .map((move) => move.from + move.to + (move.promotion ?? "")),
              practiceSource: {
                kind: "championship",
                label: point.title,
                packId: pack.id,
                checkpointId: point.id,
              },
            })
          }
        >
          Play 15+10
        </ActionButton>
      </LearnExerciseActions>
      {feedback && <StatusBanner>{feedback}</StatusBanner>}
      {shown && <StatusBanner>{point.explanation}</StatusBanner>}
      {shown && progress.solved.includes(point.id) && (
        <NextActivity
          label={
            remaining
              ? remaining.title
              : pack.id === championshipPacks.at(-1)?.id
                ? "Training scorecard"
                : "Another championship game"
          }
          onClick={() => {
            if (remaining) open(remaining);
            else nextGame();
            window.scrollTo(0, 0);
          }}
        />
      )}
      <div className="training-phases">
        <small>
          Jump to phase · {inPhase.indexOf(point) + 1}/{inPhase.length} in{" "}
          {point.phase.toLowerCase()} · {progress.solved.length}/
          {pack.checkpoints.length} solved
        </small>
        <TabStrip
          label="Training phase"
          items={trainingPhases.filter((phase) =>
            pack.checkpoints.some((p) => p.phase === phase.id),
          )}
          active={point.phase}
          onSelect={selectPhase}
        />
      </div>
      <ActionButton
        onClick={() => {
          setReplay(reviewPly);
          window.scrollTo(0, 0);
        }}
      >
        Replay full game
      </ActionButton>
      {error && <StatusBanner tone="alert">{error}</StatusBanner>}
      <p className="muted">
        {pack.match} · {pack.difficulty}
      </p>
      <p className="muted">
        <a href={pack.source.source} target="_blank" rel="noreferrer">
          Source game score
        </a>
      </p>
    </>
  );
}

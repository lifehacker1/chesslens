import { ChampionshipRehearsal } from "./ChampionshipRehearsal";
import { isRehearsalPack } from "./championshipRehearsalModel";
import { BlindDecision } from "./BlindDecision";
import { checkDecision } from "./championshipDecision";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  buildChampionshipPack,
  championshipPacks,
  isChampionshipId,
  trainingPhases,
  type TrainingPhase,
} from "./championshipPack";
import { useHistoryBack } from "./appHistory";
import { LessonList, useLessonNavigation, NextActivity } from "./LessonList";
import { MasterGameReplay, moveLabel } from "./MasterGameReplay";
import { LearnLessonFrame } from "./LearnLessonFrame";
import {
  LearnBoardControls,
  LearnBoardPanel,
  LearnExerciseActions,
} from "./LearnBoardActions";
import type { PlayHandoff } from "./PlayGame";
import {
  canPlayFullChampionshipGame,
  championshipFormats,
  championshipFullGameHandoff,
  championshipSparringHandoff,
  isChampionshipFormatId,
  type ChampionshipFormatId,
} from "./championshipSparring";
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
  visible,
  onBack,
  onReviewGame,
  onPlay,
  restore,
  onRestoreHandled,
  onScorecard,
}: {
  visible: boolean;
  onBack: () => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onPlay: (request: PlayHandoff) => void;
  restore?: Restore;
  onRestoreHandled: () => void;
  onScorecard: () => void;
}) {
  const navigation = useLessonNavigation(visible, restore);
  const [rehearsing, setRehearsing] = useState(false);
  const closeRehearsal = () => {
    setRehearsing(false);
    requestAnimationFrame(() =>
      document.getElementById("open-championship-rehearsal")?.focus(),
    );
  };
  useHistoryBack(visible && rehearsing, closeRehearsal, 4);
  useEffect(() => {
    if (restore) setRehearsing(false);
  }, [restore]);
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
    if (!navigation.studying) return null;
    try {
      return buildChampionshipPack(activeId);
    } catch {
      return null;
    }
  }, [activeId, navigation.studying]);
  if (!navigation.studying)
    return (
      <LessonList
        title={championshipTrainingTitle}
        onBack={onBack}
        current={activeId}
        options={championshipPacks.map((p) => ({
          id: p.id,
          title: p.title,
          detail:
            p.match.replace("World Championship ", "") +
            " · " +
            p.checkpoints.length +
            " positions",
        }))}
        onSelect={(id) => {
          select(id);
          navigation.open(id);
        }}
      />
    );
  return (
    <LearnLessonFrame
      title={pack?.title ?? championshipTrainingTitle}
      heading={pack?.title ?? championshipTrainingTitle}
      back={
        rehearsing
          ? "Back to championship study"
          : "Back to Championship training"
      }
      onBack={rehearsing ? closeRehearsal : navigation.back}
    >
      {pack ? (
        <>
          <div
            hidden={rehearsing}
            style={{ display: rehearsing ? "none" : "contents" }}
          >
            <TrainingLesson
              key={pack.id}
              visible={visible && !rehearsing}
              pack={pack}
              onRehearsal={() => {
                setRehearsing(true);
                window.scrollTo(0, 0);
                requestAnimationFrame(() =>
                  document
                    .querySelector<HTMLElement>(
                      ".learning-hub .learn-detail-heading h1",
                    )
                    ?.focus({ preventScroll: true }),
                );
              }}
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
          </div>
          {rehearsing && (
            <ChampionshipRehearsal
              key={pack.id}
              pack={pack}
              visible={visible}
              onBack={closeRehearsal}
              onReviewGame={onReviewGame}
            />
          )}
        </>
      ) : (
        <StatusBanner tone="alert">
          This training pack could not be loaded. You can return to Learn and
          try again.
        </StatusBanner>
      )}
      {saveError && <StatusBanner tone="alert">{saveError}</StatusBanner>}
      {!rehearsing && (
        <ActionGroup
          className="board-controls board-action-row"
          aria-label="Training scorecard access"
        >
          <ActionButton onClick={onScorecard}>
            Open training scorecard
          </ActionButton>
        </ActionGroup>
      )}
    </LearnLessonFrame>
  );
}

function TrainingLesson({
  visible,
  pack,
  nextGame,
  onRehearsal,
  onReviewGame,
  onPlay,
  restore,
  onRestoreHandled,
}: {
  visible: boolean;
  pack: Pack;
  nextGame: () => void;
  onRehearsal: () => void;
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
  const [formatId, setFormatId] = usePreference<ChampionshipFormatId>(
    "chesslens-championship-sparring-format-v1",
    "fifteen-ten",
    isChampionshipFormatId,
    setError,
  );
  const format = championshipFormats.find((item) => item.id === formatId)!;
  const index = pack.checkpoints.findIndex((p) => p.id === progress.active);
  const point = pack.checkpoints[index];
  const inPhase = pack.checkpoints.filter((p) => p.phase === point.phase);
  const after = point.recorded.after;
  const reviewPly = point.ply + (shown ? 1 : 0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [candidate, setCandidate] = useState("");
  const [checking, setChecking] = useState(false);
  const pending = useRef<AbortController | null>(null);
  function cancelCheck() {
    pending.current?.abort();
    pending.current = null;
    setChecking(false);
  }
  function resetAttempt() {
    cancelCheck();
    setCandidate("");
    setDeadline(null);
    setFeedback("");
    setShown(false);
  }
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!visible && pending.current) {
      cancelCheck();
      setFeedback("Check stopped. Check this move again to see the result.");
    }
  }, [visible]);
  function open(next: Checkpoint) {
    resetAttempt();
    setError("");
    setProgress({ ...progress, active: next.id });
  }
  useEffect(() => {
    if (!restore) return;
    if (
      restore.packId === pack.id &&
      pack.checkpoints.some((p) => p.id === restore.checkpointId)
    ) {
      resetAttempt();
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
  function finish(solved: boolean, message: string) {
    setDeadline(null);
    setCandidate("");
    setFeedback(message);
    setShown(true);
    if (solved && !progress.solved.includes(point.id))
      setProgress({ ...progress, solved: [...progress.solved, point.id] });
  }
  async function verify(uci: string) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setChecking(true);
    setError("");
    setCandidate(uci);
    setFeedback("Checking your move with Stockfish Lite…");
    try {
      const result = await checkDecision(point.fen, uci, controller.signal);
      if (controller.signal.aborted) return;
      const explanation =
        point.refutationUcis[uci] ??
        (result.reply ? "Stockfish replies " + result.reply + "." : "");
      const detail = result.accepted
        ? "Equivalent alternative accepted."
        : explanation;
      finish(
        result.accepted,
        `${result.san} · ${(100 * result.loss).toFixed(1)} points lost at depth ${result.depth}. ${detail} The board shows the game move.`,
      );
    } catch {
      if (controller.signal.aborted) return;
      setFeedback(
        "Could not check this move. Retry the check or return to study.",
      );
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setChecking(false);
      }
    }
  }
  function attempt(uci?: string) {
    if (!uci) {
      finish(false, "Time expired. No solve recorded.");
      return;
    }
    if (uci === point.uci) {
      finish(true, "");
      return;
    }
    if (deadline !== null || point.alternateUcis.includes(uci)) {
      setDeadline(null);
      void verify(uci);
      return;
    }
    setCandidate(uci);
    const reason = point.refutationUcis[uci];
    setFeedback(
      [
        "That’s a legal move, but not the one played.",
        reason,
        "Retry or check it with Stockfish.",
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
  useHistoryBack(
    visible && (replay !== null || deadline !== null || checking),
    () => {
      if (replay !== null) setReplay(null);
      else resetAttempt();
    },
    4,
  );
  if (deadline !== null)
    return (
      <BlindDecision
        fen={point.fen}
        black={point.recorded.color === "b"}
        deadline={deadline}
        submit={attempt}
        cancel={resetAttempt}
      />
    );
  if (checking)
    return (
      <>
        <StatusBanner>{feedback}</StatusBanner>
        <ActionButton onClick={resetAttempt}>Cancel check</ActionButton>
      </>
    );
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
              finish(false, "");
            }}
          >
            Show game move
          </ActionButton>
        ) : (
          <ActionButton onClick={resetAttempt}>Retry position</ActionButton>
        )}
        <ActionButton
          variant="primary"
          onClick={() =>
            onPlay(championshipSparringHandoff(pack, point, formatId))
          }
        >
          Play {format.clock}
        </ActionButton>
      </LearnExerciseActions>
      {(feedback || shown) && (
        <StatusBanner>
          {feedback}
          {shown && " " + point.explanation}
        </StatusBanner>
      )}
      {candidate && (
        <ActionButton onClick={() => void verify(candidate)}>
          Check my move
        </ActionButton>
      )}
      <div className="training-phases">
        <TabStrip
          label="Sparring format"
          items={championshipFormats}
          active={formatId}
          onSelect={setFormatId}
        />
        <small>{format.guidance}</small>
      </div>
      <ActionGroup className="decision-options" aria-label="Blind decision">
        <span>Blind decision</span>
        {[90, 180].map((seconds) => (
          <ActionButton
            key={seconds}
            onClick={() => {
              resetAttempt();
              setDeadline(Date.now() + seconds * 1000);
              window.scrollTo(0, 0);
            }}
          >
            {seconds === 90 ? "90 sec" : "3 min"}
          </ActionButton>
        ))}
        {isRehearsalPack(pack.id) && (
          <ActionButton id="open-championship-rehearsal" onClick={onRehearsal}>
            Timed rehearsal
          </ActionButton>
        )}
      </ActionGroup>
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
      <ActionGroup aria-label="Full game actions">
        <ActionButton
          onClick={() => {
            setReplay(reviewPly);
            window.scrollTo(0, 0);
          }}
        >
          Replay full game
        </ActionButton>
        {canPlayFullChampionshipGame(pack) && (
          <ActionButton
            onClick={() =>
              onPlay(championshipFullGameHandoff(pack, point, formatId))
            }
          >
            Play full game {format.clock}
          </ActionButton>
        )}
      </ActionGroup>
      <details className="learn-disclosure">
        <summary>How Championship training works</summary>
        <p>
          Follow one championship game through its key decisions. Choose a blind
          decision to hide hints, the replay and the solution. The clock runs
          until you commit one move, including time spent away. The recorded
          move earns a solve. Stockfish Lite checks other choices after you
          play. A loss of at most two expected points out of 100 also earns a
          solve. Choose a blitz, rapid or classical clock to practise the same
          position, or play a new full game against your chosen engine from move
          one. Full-game practice is separate from lesson solves. Use the
          scorecard to check first decisions. Practice formats do not determine
          a rating.
        </p>
      </details>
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

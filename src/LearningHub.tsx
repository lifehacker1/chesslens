import { ListNumber } from "./ListNumber";
import { usePortraitPhone } from "./usePortraitPhone";
import { ConversionScorecard } from "./ConversionScorecard";
import { timedAssessmentTrack } from "./conversionAssessment";
import { TrainingScorecard } from "./TrainingScorecard";
import { TrainingPathway } from "./TrainingPathway";
import {
  isScorecardTrack,
  type ScorecardTrack,
  type DisplayScorecardTrack,
  type TimedAssessmentTrack,
} from "./scorecardTracks";
import {
  LessonList,
  useLessonNavigation,
  NextActivity,
  useListReturn,
} from "./LessonList";
import { championshipPacks } from "./championshipPack";
import championshipSource from "./championshipPack.json";
import { GamePlayers } from "./GameWinner";
import {
  LearnBoardControls,
  LearnBoardPanel,
  LearnExerciseActions,
} from "./LearnBoardActions";
import {
  ChampionshipTraining,
  championshipTrainingTitle,
} from "./ChampionshipTraining";
import { MiddlegameClassroom } from "./MiddlegameClassroom";
import {
  isMiddlegameProgress,
  middlegameLessons,
  middlegameProgressKey,
} from "./middlegameLessons";
import { CurrentMasters } from "./CurrentMasters";
import { TimedStudyBoard } from "./TimedStudyBoard";
import { advancedTactics } from "./brilliancyPack";
import { StarterSkills, skillPacks } from "./StarterSkills";
import { AdvancedTactics } from "./AdvancedTactics";
import { REVIEW_MODEL } from "./review";
import { DeepReview } from "./DeepReview";
import { PracticeProgress } from "./PracticeProgress";
import { LibraryInsights } from "./LibraryInsights";
import { isPositionPracticeGame } from "./insightAnalysis";
import type { PatternGame } from "./patterns.worker";
import { usePreference, isDraft } from "./preferences";
import { playedDate, recurringPositions } from "./weaknessPatterns";
import { useEffect, useLayoutEffect, useMemo, useState, useRef } from "react";
import { Chess } from "chess.js";
import openings from "./openings.json";
import { analyse, type AnalysisOptions } from "./engine";
import { expectedPoints, parseGame, type Evaluation, classify } from "./game";
import {
  criticalMoments,
  endgameCategories,
  engineLine,
  explainMove,
  legalLine,
  lessons,
  nextPractice,
  phase,
  resumeEndgameLesson,
  score,
  solvesLesson,
  uci,
  type EndgameCategory,
  type Game,
} from "./learning";
import {
  emptyLearning,
  loadLearning,
  editLearning,
  recordCoachCompletion,
  listCoachCompletions,
  type LearningData,
  type Puzzle,
} from "./learningStorage";
import {
  listSavedGames,
  type ReviewSession,
  type SavedGame,
} from "./reviewStorage";
import { StudyBoard } from "./StudyBoard";
import { masterGames, type MasterGamePack } from "./masterGames";
import {
  coachPointId,
  type CoachCompletion,
  type CoachOutcome,
} from "./coachProgress";
import { anandModules, anandProgress } from "./anandCurriculum";
import { championships, grandmasters } from "./masterArchive";
import { MasterGameReplay, moveLabel } from "./MasterGameReplay";
import {
  MasterOpenings,
  type OpeningPreview,
  type OpeningRestoreRequest,
} from "./MasterOpenings";
import { masterOpenings } from "./openingCatalogue";
import type { PlayHandoff, PlayRequest } from "./PlayGame";
import type { PlayPracticeSource } from "./playStorage";
import { GameIcon } from "./GameIcon";
import { CoordinateTrainer } from "./CoordinateTrainer";
import { summary as coordinateSummary } from "./coordinateTraining";
import { LearnHeading } from "./LearnHeading";
import { useHistoryBack } from "./appHistory";
import { MoveGradeIcon } from "./MoveGradeIcon";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  SurfacePanel,
  TabStrip,
} from "./uiPrimitives";

export type LearnRestoreRequest = {
  nonce: number;
  source: PlayPracticeSource;
};

function MasterGamesSection({
  onPlay,
  onReviewGame,
  origin,
  restore,
  back,
  onBack,
  visible = true,
  onReturnToScorecard,
  onDefenseScorecard,
}: {
  onPlay?: (handoff: PlayHandoff) => void;
  origin: "home" | "practice";
  onReviewGame: (pgn: string, ply: number) => void;
  restore?: {
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "master-game" }>;
  };
  back: string;
  onBack: () => void;
  visible?: boolean;
  onReturnToScorecard?: () => void;
  onDefenseScorecard?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [archiveView, setArchiveView] = useState<
    "games" | "players" | "events" | "current"
  >("games");
  const [archiveEntry, setArchiveEntry] = useState<string | null>(null);
  const [archiveQuery, setArchiveQuery] = useState("");
  const [pointIdx, setPointIdx] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [scoreCount, setScoreCount] = useState(0);
  const completionSent = useRef(false);
  const pendingCoachSave = useRef<Promise<boolean> | null>(null);
  const coachNavigation = useRef(0);
  const coachMounted = useRef(true);
  useEffect(() => {
    coachMounted.current = true;
    return () => {
      coachMounted.current = false;
    };
  }, []);
  const [unsavedCoachEvents, setUnsavedCoachEvents] = useState<
    CoachCompletion[]
  >([]);
  const [coachSaving, setCoachSaving] = useState(false);
  const [coachPath, setCoachPath] = useState(false);
  const [coachHistory, setCoachHistory] = useState<CoachCompletion[] | null>(
    null,
  );
  const [coachReadError, setCoachReadError] = useState(false);
  const [coachReload, setCoachReload] = useState(0);
  useEffect(() => {
    if (!visible || archiveEntry !== "anand" || selectedId) return;
    let current = true;
    setCoachHistory(null);
    setCoachReadError(false);
    void listCoachCompletions().then(
      (events) => {
        if (current) setCoachHistory(events);
      },
      () => {
        if (current) setCoachReadError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [visible, archiveEntry, selectedId, coachReload]);
  const progress = coachHistory ? anandProgress(coachHistory) : null;
  async function persistCoachEvent(event: CoachCompletion) {
    try {
      await recordCoachCompletion(event);
      setUnsavedCoachEvents((previous) =>
        previous.filter((e) => e.id !== event.id),
      );
      return true;
    } catch {
      setUnsavedCoachEvents((previous) =>
        previous.some((e) => e.id === event.id)
          ? previous
          : [...previous, event],
      );
      return false;
    }
  }
  function finishCoachPoint(outcome: CoachOutcome) {
    if (completionSent.current || !pack || !point) return false;
    completionSent.current = true;
    setCoachSaving(true);
    pendingCoachSave.current = persistCoachEvent({
      id: crypto.randomUUID(),
      pointId: coachPointId(pack.id, point.ply),
      completedAt: Date.now(),
      outcome,
    }).finally(() => setCoachSaving(false));
    return true;
  }
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const trainerRef = useRef<HTMLElement>(null);
  const showingReplay = replayPly !== null;
  const rememberGame = useListReturn(visible && !selectedId);
  const rememberProfile = useListReturn(
    visible && !archiveEntry && !selectedId,
  );
  useEffect(() => {
    if (!restore) return;
    coachNavigation.current++;
    const src = restore.source;
    const found = masterGames.find((g) => g.id === src.gameId);
    if (!found) {
      setSelectedId(null);
      return;
    }
    const clampedIdx = Math.max(
      0,
      Math.min(found.turningPoints.length - 1, src.pointIdx),
    );
    const guided =
      src.coachPath === "anand-v1" &&
      anandModules.some((module) =>
        module.decisions.some(
          (d) => d.gameId === found.id && d.pointIdx === clampedIdx,
        ),
      );
    setCoachPath(guided);
    if (guided) {
      setArchiveView("players");
      setArchiveEntry("anand");
    }
    setSelectedId(found.id);
    setPointIdx(clampedIdx);
    setReplayPly(src.replayPly ?? null);
    completionSent.current = !!src.solved || !!src.revealed;
    setSolved(!!src.solved);
    setRevealed(!!src.revealed);
    setHintShown(!!src.hintShown);
    setFeedback("");
  }, [restore?.nonce]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    trainerRef.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [selectedId, showingReplay, archiveEntry]);

  const pack: MasterGamePack | undefined = masterGames.find(
    (g) => g.id === selectedId,
  );
  const point = pack?.turningPoints[pointIdx];
  const replay = useMemo(() => (pack ? parseGame(pack.pgn) : null), [pack]);
  useHistoryBack(
    visible && !pack && !!archiveEntry,
    () => setArchiveEntry(null),
    4,
  );
  const closePack = () => {
    const finish = () => {
      if (!coachMounted.current) return;
      coachNavigation.current++;
      setCoachSaving(false);
      if (onReturnToScorecard) onReturnToScorecard();
      else {
        setCoachHistory(null);
        setCoachPath(false);
        setSelectedId(null);
      }
    };
    if (onReturnToScorecard || archiveEntry === "anand") {
      const pending = pendingCoachSave.current;
      if (pending) {
        void pending.then((saved) => {
          if (saved && pendingCoachSave.current === pending) {
            pendingCoachSave.current = null;
            finish();
          }
        });
      } else if (!unsavedCoachEvents.length) finish();
    } else finish();
  };
  useHistoryBack(visible && !!pack, closePack, 4);
  useHistoryBack(
    visible && !!pack && showingReplay,
    () => setReplayPly(null),
    5,
  );

  function openPack(id: string, initialPoint = 0, guided = false) {
    coachNavigation.current++;
    setCoachSaving(false);
    setCoachHistory(null);
    setCoachPath(guided);
    setCoachReadError(false);
    pendingCoachSave.current = null;
    completionSent.current = false;
    setSelectedId(id);
    setReplayPly(null);
    setPointIdx(initialPoint);
    setHintShown(false);
    setRevealed(false);
    setSolved(false);
    setFeedback("");
    setScoreCount(0);
  }

  function stepTo(nextIdx: number) {
    if (!pack) return;
    const bounded = Math.max(
      0,
      Math.min(pack.turningPoints.length - 1, nextIdx),
    );
    completionSent.current = false;
    setPointIdx(bounded);
    setHintShown(false);
    setRevealed(false);
    setSolved(false);
    setFeedback("");
  }

  async function nextCoachDecision() {
    if (coachSaving || unsavedCoachEvents.length) return;
    setCoachSaving(true);
    setCoachReadError(false);
    const pending = pendingCoachSave.current;
    const navigation = coachNavigation.current;
    try {
      if (pending && !(await pending)) return;
      const events = await listCoachCompletions();
      if (!coachMounted.current || coachNavigation.current !== navigation)
        return;
      const next = anandProgress(events).next;
      if (next && (next.gameId !== pack?.id || next.pointIdx !== pointIdx))
        openPack(next.gameId, next.pointIdx, true);
      else closePack();
    } catch {
      if (coachMounted.current && coachNavigation.current === navigation)
        setCoachReadError(true);
    } finally {
      if (coachMounted.current && coachNavigation.current === navigation)
        setCoachSaving(false);
    }
  }

  if (!pack || !point) {
    const entries = archiveView === "players" ? grandmasters : championships;
    const entry = archiveEntry
      ? entries.find((item) => item.id === archiveEntry)
      : undefined;
    const normalize = (text: string) =>
      text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const query = normalize(archiveQuery.trim());
    const matches = (text: string) => normalize(text).includes(query);
    const games = entry
      ? masterGames.filter((game) => entry.gameIds.includes(game.id))
      : masterGames.filter((game) =>
          matches(`${game.title} ${game.year} ${game.subtitle}`),
        );
    const filteredEntries = entries.filter((item) =>
      matches(`${item.title} ${item.subtitle}`),
    );
    return (
      <section className="learning-card master-games-card" ref={trainerRef}>
        <LearnHeading
          title={entry?.title ?? "Grand Masters"}
          back={entry ? "Back to catalogue" : back}
          onBack={entry ? () => setArchiveEntry(null) : onBack}
        />
        {entry?.id === "anand" && (
          <section
            className="master-archive-profile"
            aria-label="Anand coaching path"
          >
            <h2 id="anand-coach-heading" tabIndex={-1}>
              Train with Anand’s games
            </h2>
            <p>
              Work through Anand’s recorded decisions, then revisit hints and
              reveals.
            </p>
            {coachReadError ? (
              <StatusBanner tone="alert">
                Could not load coaching progress.{" "}
                <ActionButton onClick={() => setCoachReload((n) => n + 1)}>
                  Retry loading progress
                </ActionButton>
              </StatusBanner>
            ) : progress ? (
              <>
                <p aria-live="polite">
                  {progress.solved}/{progress.total} without hints ·{" "}
                  {progress.assisted} assisted · {progress.revealed} revealed
                </p>
                {progress.next ? (
                  <>
                    <p>
                      Next: {progress.next.module} · {progress.next.label}
                    </p>
                    <ActionButton
                      id="anand-coach-continue"
                      variant="primary"
                      onClick={() => {
                        rememberGame("anand-coach-heading");
                        openPack(
                          progress.next!.gameId,
                          progress.next!.pointIdx,
                          true,
                        );
                      }}
                    >
                      {progress.next.status === "unseen"
                        ? "Continue coaching"
                        : "Revisit coaching"}
                    </ActionButton>
                  </>
                ) : (
                  <p>
                    All {progress.total} decisions practised without hints.
                    Replay the games below any time.
                  </p>
                )}
                {onDefenseScorecard && (
                  <ActionButton onClick={onDefenseScorecard}>
                    Check-evasion assessment
                  </ActionButton>
                )}
                {anandModules.map((module) => (
                  <p key={module.title} className="muted">
                    {module.title} ·{" "}
                    {
                      progress.decisions.filter(
                        (d) =>
                          d.module === module.title && d.status === "solved",
                      ).length
                    }
                    /{module.decisions.length} without hints
                  </p>
                ))}
                <p className="muted">
                  Practice progress is not a rating or evidence of improvement.
                  Take the assessment baseline before practice for a
                  fresh-position comparison.
                </p>
              </>
            ) : (
              <p role="status">Loading coaching progress…</p>
            )}
          </section>
        )}
        {entry ? (
          <div className="master-archive-profile">
            <p className="muted">{entry.subtitle}</p>
            <p>{entry.achievement}</p>
            <p>
              <strong>What to study</strong> {entry.studyFocus}
            </p>
            <a href={entry.source} target="_blank" rel="noreferrer">
              Historical source
            </a>
          </div>
        ) : (
          <div className="master-archive-tools">
            <TabStrip
              label="Grand Masters catalogue"
              active={archiveView}
              items={[
                { id: "games", label: "Games" },
                { id: "players", label: "Players" },
                { id: "events", label: "Championships" },
                { id: "current", label: "Current players" },
              ]}
              onSelect={(view) => {
                setArchiveView(view);
                setArchiveQuery("");
              }}
            />
            {archiveView !== "current" && (
              <input
                type="search"
                aria-label="Search Grand Masters catalogue"
                placeholder={
                  archiveView === "players"
                    ? "Search players"
                    : archiveView === "events"
                      ? "Search by match or year"
                      : "Search games"
                }
                value={archiveQuery}
                onChange={(event) => setArchiveQuery(event.target.value)}
              />
            )}
          </div>
        )}
        {entry && <h2>Study a game</h2>}
        {archiveView === "current" ? (
          <CurrentMasters active={visible} onReviewGame={onReviewGame} />
        ) : (
          <div className="master-games-list">
            {entry || archiveView === "games"
              ? games.map((g, i) => (
                  <button
                    type="button"
                    key={g.id}
                    className="master-game-row"
                    id={"master-game-" + g.id}
                    onClick={() => {
                      rememberGame("master-game-" + g.id);
                      openPack(g.id);
                    }}
                  >
                    <ListNumber position={i + 1} />
                    <span className="master-game-row-text">
                      <strong>{g.title}</strong>
                      <small>
                        {g.turningPoints.length} turning points · {g.subtitle}
                      </small>
                    </span>
                    <span className="master-game-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ))
              : filteredEntries.map((item, i) => (
                  <button
                    type="button"
                    key={item.id}
                    className="master-game-row"
                    id={"master-profile-" + item.id}
                    onClick={() => {
                      rememberProfile("master-profile-" + item.id);
                      setArchiveEntry(item.id);
                    }}
                  >
                    <ListNumber position={i + 1} />
                    <span className="master-game-row-text">
                      <strong>{item.title}</strong>
                      <small>{item.subtitle}</small>
                    </span>
                    <span className="master-game-chevron" aria-hidden="true">
                      ›
                    </span>
                  </button>
                ))}
            {!entry &&
              !(archiveView === "games"
                ? games.length
                : filteredEntries.length) && (
                <p role="status">No matches. Try another search.</p>
              )}
          </div>
        )}
      </section>
    );
  }

  const displayFen =
    solved || revealed
      ? (() => {
          const b = new Chess(point.fen);
          b.move({
            from: point.solutionUci.slice(0, 2),
            to: point.solutionUci.slice(2, 4),
            promotion: point.solutionUci[4],
          });
          return b.fen();
        })()
      : point.fen;

  return (
    <section className="learning-card master-games-card" ref={trainerRef}>
      <LearnHeading
        title={pack.title}
        back={
          showingReplay
            ? "Back to challenge"
            : onReturnToScorecard
              ? "Back to training scorecard"
              : archiveEntry
                ? "Back to profile or championship"
                : "All Grand Masters"
        }
        onBack={showingReplay ? () => setReplayPly(null) : closePack}
      />
      {!showingReplay && (
        <p className="eyebrow">
          {point.side === "w" ? "White" : "Black"} to move ·{" "}
          {coachPath
            ? anandModules.find((module) =>
                module.decisions.some((d) => d.gameId === pack.id),
              )?.title
            : `${pointIdx + 1} OF ${pack.turningPoints.length} · SCORE ${scoreCount}/${pack.turningPoints.length}`}
        </p>
      )}
      {replayPly !== null && replay ? (
        <>
          <p className="muted">
            <GamePlayers
              white={replay.headers.White || "White"}
              black={replay.headers.Black || "Black"}
              result={replay.headers.Result}
            />
          </p>
          <MasterGameReplay
            {...replay}
            ply={replayPly}
            onPly={setReplayPly}
            label="Master game replay board"
            onReview={() => onReviewGame(pack.pgn, replayPly)}
            play={
              onPlay
                ? {
                    disabled: new Chess(replay.fens[replayPly]).isGameOver(),
                    run: () =>
                      onPlay({
                        fen: replay.fens[replayPly],
                        preferredSide: pack.side,
                        sessionType: "position-practice",
                        priorFen: replay.fens[0],
                        priorMoves:
                          replayPly > 0
                            ? replay.moves.slice(0, replayPly).map(uci)
                            : undefined,
                        practiceSource: {
                          kind: "master-game",
                          label: `${pack.title} · ${
                            replayPly > 0
                              ? `after ${moveLabel(replay.moves[replayPly - 1])}`
                              : "Starting position"
                          }`,
                          gameId: pack.id,
                          pointIdx,
                          replayPly,
                          origin,
                          ...(coachPath
                            ? {
                                coachPath: "anand-v1" as const,
                                solved,
                                revealed,
                                hintShown,
                              }
                            : {}),
                        },
                      }),
                  }
                : undefined
            }
          />
          {replayPly === replay.moves.length && (
            <NextActivity
              label={
                onReturnToScorecard
                  ? "Return to training scorecard"
                  : "Try another game"
              }
              onClick={closePack}
            />
          )}
        </>
      ) : (
        <>
          <p className="master-challenge-prompt">{point.prompt}</p>
          <TimedStudyBoard
            finished={solved || revealed}
            key={`${pack.id}:${pointIdx}`}
            fen={displayFen}
            flipped={point.side === "b"}
            label="Master game challenge board"
            onReview={() => onReviewGame(pack.pgn, point.ply)}
            last={
              solved || revealed
                ? {
                    from: point.solutionUci.slice(0, 2),
                    to: point.solutionUci.slice(2, 4),
                  }
                : undefined
            }
            onMove={
              !solved && !revealed
                ? (uciMove) => {
                    const accepted = [
                      point.solutionUci,
                      ...(point.alternateUcis || []),
                    ];
                    if (accepted.includes(uciMove)) {
                      if (!finishCoachPoint(hintShown ? "assisted" : "solved"))
                        return;
                      setSolved(true);
                      if (!hintShown) setScoreCount((n) => n + 1);
                      const masterMove = `${point.moveNumber}${point.side === "w" ? "." : "…"} ${point.playedSan}`;
                      if (uciMove === point.solutionUci) {
                        setFeedback(
                          `${point.historicalChoice ? "Recorded move" : "Correct"} — ${masterMove}! ${point.explanation}`,
                        );
                      } else {
                        const alternative = new Chess(point.fen).move(
                          uciMove,
                        ).san;
                        setFeedback(
                          `Good alternative: ${alternative}. The master played ${masterMove}; showing the recorded continuation. ${point.explanation}`,
                        );
                      }
                    } else {
                      setFeedback(
                        "Not the master continuation. Try another candidate or use Master hint.",
                      );
                    }
                  }
                : undefined
            }
          />
          {feedback && <p role="status">{feedback}</p>}
          {unsavedCoachEvents.length > 0 && (
            <StatusBanner tone="alert">
              Coach progress was not saved on this device.{" "}
              <ActionButton
                disabled={coachSaving}
                onClick={async () => {
                  setCoachSaving(true);
                  const retry = Promise.all(
                    unsavedCoachEvents.map(persistCoachEvent),
                  ).then((results) => results.every(Boolean));
                  pendingCoachSave.current = retry;
                  await retry;
                  setCoachSaving(false);
                }}
              >
                Retry saving progress
              </ActionButton>
            </StatusBanner>
          )}
          {hintShown && !solved && !revealed && <p>{point.hint}</p>}
          <LearnExerciseActions label="Master game exercise actions">
            <button
              type="button"
              disabled={solved || revealed || hintShown}
              onClick={() => setHintShown(true)}
            >
              Master hint
            </button>
            <button
              type="button"
              disabled={solved || revealed}
              onClick={() => {
                if (!finishCoachPoint("revealed")) return;
                setRevealed(true);
                setFeedback(
                  `Master move: ${point.moveNumber}${point.side === "w" ? "." : "…"} ${point.playedSan}. ${point.explanation}`,
                );
              }}
            >
              Reveal master move
            </button>
            {coachPath && (solved || revealed) && (
              <ActionButton
                variant="primary"
                disabled={coachSaving || unsavedCoachEvents.length > 0}
                onClick={() => void nextCoachDecision()}
              >
                Next coaching decision
              </ActionButton>
            )}
            {coachPath && coachReadError && (
              <StatusBanner tone="alert">
                Could not load the next decision. Try again.
              </StatusBanner>
            )}
            {!coachPath &&
              (solved || revealed) &&
              pointIdx + 1 === pack.turningPoints.length && (
                <NextActivity
                  label={
                    pack.scoreExcerpt ? "Replay the excerpt" : "Replay the game"
                  }
                  onClick={() => setReplayPly(0)}
                />
              )}
            {!coachPath && pointIdx + 1 < pack.turningPoints.length && (
              <button
                type="button"
                className={solved || revealed ? "primary" : ""}
                disabled={
                  archiveEntry === "anand" &&
                  (coachSaving || unsavedCoachEvents.length > 0)
                }
                onClick={() => stepTo(pointIdx + 1)}
              >
                Next turning point
              </button>
            )}
            {onPlay && (
              <button
                type="button"
                disabled={
                  new Chess(displayFen).isGameOver() ||
                  (coachPath && (coachSaving || unsavedCoachEvents.length > 0))
                }
                onClick={() =>
                  onPlay({
                    fen: displayFen,
                    preferredSide: point.side,
                    sessionType: "position-practice",
                    priorFen: replay?.fens[0],
                    priorMoves:
                      replay && (point.ply > 0 || solved || revealed)
                        ? replay.moves
                            .slice(
                              0,
                              solved || revealed ? point.ply + 1 : point.ply,
                            )
                            .map(uci)
                        : undefined,
                    practiceSource: {
                      kind: "master-game",
                      label: `${pack.title} · move ${point.moveNumber}${point.side === "w" ? "." : "…"}${
                        solved || revealed ? ` after ${point.playedSan}` : ""
                      }`,
                      gameId: pack.id,
                      pointIdx,
                      replayPly: null,
                      origin,
                      solved,
                      revealed,
                      hintShown,
                      ...(coachPath ? { coachPath: "anand-v1" as const } : {}),
                    },
                  })
                }
              >
                Play vs Stockfish
              </button>
            )}
          </LearnExerciseActions>
        </>
      )}
      <div className="master-record-actions">
        {" "}
        {!showingReplay && (
          <ActionButton
            disabled={
              coachPath && (coachSaving || unsavedCoachEvents.length > 0)
            }
            onClick={() => setReplayPly(point.ply)}
          >
            {pack.scoreExcerpt ? "Replay game excerpt" : "Replay full game"}
          </ActionButton>
        )}
        {pack.source && (
          <a
            className="master-game-source"
            href={pack.source}
            target="_blank"
            rel="noreferrer"
          >
            {pack.sourceLicense ? "Lichess game record" : "Game record"}
          </a>
        )}
        {pack.sourceLicense && (
          <a
            className="master-game-source"
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            {pack.sourceLicense}
          </a>
        )}
      </div>
    </section>
  );
}

function Variation({
  title,
  root,
  moves,
  step,
  evaluation,
  flipped,
}: {
  title: string;
  root: string;
  moves: string[];
  step: number;
  evaluation?: Evaluation;
  flipped: boolean;
}) {
  const line = legalLine(root, moves),
    current = line[Math.min(step, line.length) - 1];
  return (
    <article>
      <h3>{title}</h3>
      <p>
        White evaluation: <strong>{score(evaluation)}</strong>
      </p>
      <StudyBoard
        fen={current?.fen || root}
        last={current}
        flipped={flipped}
        label={`${title} position`}
      />
      <p className="line-notation">
        {line.map((m, i) => (
          <span key={i} className={i === step - 1 ? "active" : ""}>
            {m.san}{" "}
          </span>
        ))}
      </p>
      {step > line.length && <small>End of available line.</small>}
    </article>
  );
}
function Comparison({
  game,
  ply,
  evaluations,
  pgn,
  fromReview,
  onPlay,
  onReview,
  restore,
}: {
  game: Game;
  ply: number;
  evaluations: Record<number, Evaluation>;
  pgn: string;
  fromReview?: boolean;
  onReview: () => void;
  onPlay?: (handoff: PlayHandoff) => void;
  restore?: {
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "coach" }>;
  };
}) {
  const [step, setStep] = useState(0);
  const [line, setLine] = useState<"played" | "engine">("played");
  const [reverseBoard, setReverseBoard] = useState(false);
  const move = game.moves[ply - 1],
    before = evaluations[ply - 1],
    after = evaluations[ply];
  const played = [uci(move), ...engineLine(after)],
    recommended = engineLine(before);
  const playedLine = legalLine(move.before, played),
    recommendedLine = legalLine(move.before, recommended);
  const max = Math.max(playedLine.length, recommendedLine.length);
  useEffect(() => {
    if (!restore || !restore.source.comparing) return;
    if (restore.source.line) setLine(restore.source.line);
    if (restore.source.step !== undefined)
      setStep(Math.max(0, Math.min(max, restore.source.step)));
  }, [restore?.nonce, max]);
  const activeBranch = line === "engine" ? recommendedLine : playedLine;
  const activeStepMoves = activeBranch.slice(
    0,
    Math.min(step, activeBranch.length),
  );
  const displayedCompareFen = activeStepMoves.at(-1)?.fen || move.before;
  return (
    <section className="learning-card">
      <TabStrip<"played" | "engine">
        className="compare-line-picker"
        label="Comparison line"
        active={line}
        items={[
          { id: "played", label: "Your move" },
          { id: "engine", label: "Engine line" },
        ]}
        onSelect={setLine}
      />
      <LearnBoardPanel comparison>
        {" "}
        <div className="variation-grid" data-compare-line={line}>
          <Variation
            title="Your move"
            root={move.before}
            moves={played}
            step={step}
            evaluation={after}
            flipped={(move.color === "b") !== reverseBoard}
          />
          <Variation
            title="Engine recommendation"
            root={move.before}
            moves={recommended}
            step={step}
            evaluation={before}
            flipped={(move.color === "b") !== reverseBoard}
          />
        </div>
        <LearnBoardControls
          flipped={(move.color === "b") !== reverseBoard}
          onFlip={() => setReverseBoard(!reverseBoard)}
          onReview={onReview}
          navigation={{ index: step, last: max, onNavigate: setStep }}
        />
      </LearnBoardPanel>
      <LearnExerciseActions label="Comparison actions">
        <strong>
          {step === 0 ? "Same starting position" : `Continuation ply ${step}`}
        </strong>
        <button onClick={() => setStep(0)}>Reset comparison</button>
        {onPlay && (
          <button
            type="button"
            disabled={new Chess(displayedCompareFen).isGameOver()}
            onClick={() => {
              const prefix = [
                ...game.moves.slice(0, ply - 1).map(uci),
                ...activeStepMoves.map((m) => m.uci),
              ];
              onPlay({
                fen: displayedCompareFen,
                preferredSide: move.color,
                sessionType: "position-practice",
                priorFen: game.fens[0],
                priorMoves: prefix.length ? prefix : undefined,
                practiceSource: {
                  kind: "coach",
                  label: `Compare · ${Math.ceil(ply / 2)}${move.color === "w" ? "." : "…"} ${move.san} (${line === "engine" ? "Engine line" : "Your move"})`,
                  pgn,
                  ply,
                  comparing: true,
                  line,
                  step,
                  fromReview,
                },
              });
            }}
          >
            Play vs Stockfish
          </button>
        )}
      </LearnExerciseActions>
      <small>
        Evaluations are from White’s perspective at the start of each line.
      </small>
    </section>
  );
}
function OpeningExplorer({ game, ply }: { game: Game; ply: number }) {
  const result = useMemo(() => {
    const positions = game.fens
      .slice(0, ply + 1)
      .map((f) => f.split(" ").slice(0, 4).join(" "));
    let match: (typeof openings)[number] | undefined;
    for (let i = positions.length - 1; i >= 0 && !match; i--)
      match = openings.find((o) => o.position === positions[i]);
    const prefix = game.moves.slice(0, ply).map(uci),
      continuations = new Map<string, number>();
    for (const opening of openings)
      if (
        prefix.every((m, i) => opening.moves[i] === m) &&
        opening.moves.length > ply
      ) {
        const next = opening.moves[ply];
        continuations.set(next, (continuations.get(next) || 0) + 1);
      }
    return {
      match,
      continuations: [...continuations].sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [game, ply]);
  const name = result.match?.name || "";
  const plan = /Sicilian/.test(name)
    ? "White often seeks central space and development; Black challenges the centre asymmetrically with the c-pawn. Pawn breaks depend on the variation."
    : /French|Caro-Kann/.test(name)
      ? "Develop behind the pawn structure and prepare central pawn breaks. Pay attention to the activity of the light-squared bishop."
      : /Queen|Indian|Slav/.test(name)
        ? "Develop toward the centre, finish king safety and choose a pawn break that challenges the opponent’s central pawns."
        : "Develop minor pieces, contest the centre and prepare king safety. Avoid repeated moves without a concrete reason.";
  return (
    <section className="learning-card">
      <h2>Opening explorer</h2>
      <h3>
        {result.match
          ? `${result.match.eco} · ${name}`
          : "No named opening reached yet"}
      </h3>
      {result.match && <p>{result.match.pgn}</p>}
      <p>
        <strong>General study plan:</strong> {plan}
      </p>
      <p className="muted">
        Educational guidelines, not engine conclusions. Continuations below
        count catalogue lines sharing this move order, not games played or win
        rates.
      </p>
      <ul>
        {result.continuations.map(([move, count]) => (
          <li key={move}>
            {legalLine(game.fens[ply], [move])[0]?.san || move} · {count}{" "}
            catalogue lines
          </li>
        ))}
      </ul>
      {!result.continuations.length && (
        <p>No catalogue continuations for this move order.</p>
      )}
      <small>
        Opening names: Lichess chess-openings, CC0. Includes position matching
        for named transpositions.
      </small>
    </section>
  );
}
function Exercise({
  puzzle,
  nextActivity,
  options,
  analysisRunning,
  onRecord,
  onBack,
  onPlay,
  onReviewGame,
}: {
  puzzle: Puzzle;
  nextActivity?: { label: string; onClick: () => void };
  options: AnalysisOptions;
  analysisRunning: boolean;
  onRecord: (assisted: boolean) => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onBack: () => void;
  onPlay?: (handoff: PlayHandoff) => void;
}) {
  const [hint, setHint] = useState(0),
    [message, setMessage] = useState(""),
    [done, setDone] = useState(false),
    [attempted, setAttempted] = useState(false),
    [fen, setFen] = useState(puzzle.fen);
  const [candidate, setCandidate] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function verify() {
    if (!candidate || analysisRunning) return;
    const abort = new AbortController();
    controller.current = abort;
    setVerifying(true);
    setMessage("Checking both positions with " + options.engine.name + "…");
    const results: Record<number, Evaluation> = {};
    try {
      await analyse(
        [puzzle.fen, legalLine(puzzle.fen, [candidate])[0].fen],
        (i, e) => {
          results[i] = e;
        },
        abort.signal,
        { ...options, useCache: false },
      );
      if (abort.signal.aborted) return;
      if (!results[0] || !results[1]) throw new Error("Incomplete analysis");
      const white = new Chess(puzzle.fen).turn() === "w";
      if (
        expectedPoints(results[0], white) - expectedPoints(results[1], white) <=
        0.02
      ) {
        const m = legalLine(puzzle.fen, [candidate])[0];
        setFen(m.fen);
        setLast(m);
        setDone(true);
        onRecord(hint > 0 || attempted);
        setMessage(
          "Engine verified: your alternative preserves the expected score within two points at this analysis depth.",
        );
      } else {
        setAttempted(true);
        setMessage(
          "The new engine check prefers another move. Try again or request a hint.",
        );
      }
    } catch {
      if (!abort.signal.aborted)
        setMessage(
          "Verification failed. Your move remains unverified. Retry when the engine is available.",
        );
    } finally {
      if (!abort.signal.aborted) setVerifying(false);
    }
  }
  const line = legalLine(puzzle.fen, engineLine(puzzle.before));
  const [last, setLast] = useState<{ from: string; to: string }>();
  function submit(move: string) {
    setCandidate(null);
    const white = new Chess(puzzle.fen).turn() === "w";
    const candidates = [puzzle.before, ...(puzzle.before.lines || [])];
    const known = candidates.find((e) => e.best === move);
    const good =
      known &&
      expectedPoints(puzzle.before, white) - expectedPoints(known, white) <=
        0.02;
    if (good) {
      const m = legalLine(puzzle.fen, [move])[0];
      setFen(m.fen);
      setLast(m);
      setDone(true);
      setMessage(
        "Good solution: this move is within two expected-score points of the saved engine recommendation.",
      );
      onRecord(hint > 0 || attempted);
    } else {
      setMessage(
        known
          ? "The saved engine analysis prefers another move. Try again, or use a hint."
          : "This legal move was not evaluated in the saved candidate lines. It is unverified, not marked wrong. Try the saved recommendation or inspect it in Review.",
      );
      if (known) setAttempted(true);
      else setCandidate(move);
    }
  }
  return (
    <section className="learning-card learn-board-panel">
      <LearnHeading
        title="Find a better move"
        back="Back to practice list"
        onBack={onBack}
      />
      <p className="learn-turn">
        {new Chess(puzzle.fen).turn() === "w" ? "White" : "Black"} to move
      </p>
      <TimedStudyBoard
        finished={done}
        onReview={() => onReviewGame(puzzle.pgn, Math.max(0, puzzle.ply - 1))}
        fen={fen}
        onMove={done || verifying ? undefined : submit}
        last={last}
        flipped={new Chess(puzzle.fen).turn() === "b"}
      />
      <StatusBanner className="learn-practice-feedback">
        {message || "Choose a piece, then its destination."}
      </StatusBanner>
      {candidate && !done && (
        <ActionButton
          disabled={verifying || analysisRunning}
          onClick={() => void verify()}
        >
          Verify this move with {options.engine.name}
        </ActionButton>
      )}
      {candidate && analysisRunning && (
        <p>
          Wait for the game analysis to finish before verifying another move.
        </p>
      )}
      {verifying && (
        <ActionButton
          onClick={() => {
            controller.current?.abort();
            setVerifying(false);
            setMessage("Verification cancelled.");
          }}
        >
          Cancel verification
        </ActionButton>
      )}
      {hint > 0 && (
        <p>
          {hint === 1
            ? `Hint: consider the piece on ${line[0]?.from}.`
            : hint === 2
              ? `Hint: consider ${line[0]?.to} as a destination.`
              : `Saved solution: ${line.map((m) => m.san).join(" ")}`}
        </p>
      )}
      <LearnExerciseActions label="Exercise actions">
        <ActionButton
          disabled={done || verifying || hint >= 3}
          onClick={() => setHint((h) => h + 1)}
        >
          Hint
        </ActionButton>
        <ActionButton
          disabled={done || verifying}
          onClick={() => {
            setHint(3);
            setDone(true);
            setMessage("Solution revealed. Revisit this position soon.");
            onRecord(true);
          }}
        >
          Reveal solution
        </ActionButton>
        {onPlay && (
          <ActionButton
            type="button"
            disabled={verifying || new Chess(fen).isGameOver()}
            onClick={() =>
              onPlay({
                fen,
                preferredSide: new Chess(puzzle.fen).turn(),
                sessionType: "position-practice",
                practiceSource: {
                  kind: "puzzle",
                  label: `Practice · ${puzzle.title}`,
                  puzzleId: puzzle.id,
                  fen,
                },
              })
            }
          >
            Play vs Stockfish
          </ActionButton>
        )}
      </LearnExerciseActions>
      {done && nextActivity && <NextActivity {...nextActivity} />}
      {done && (
        <ActionButton
          onClick={() => {
            setDone(false);
            setHint(0);
            setAttempted(false);
            setMessage("");
            setCandidate(null);
            setFen(puzzle.fen);
            setLast(undefined);
          }}
        >
          Try position again
        </ActionButton>
      )}
      <small>
        {puzzle.title} · {puzzle.attempts} attempts · Depth{" "}
        {puzzle.before.depth} · Streak {puzzle.streak}
      </small>
    </section>
  );
}
function Endgames({
  visible,
  onBack,
  onFinish,
  data,
  update,
  onPlay,
  restore,
  onScorecard,
}: {
  visible: boolean;
  onBack: () => void;
  data: LearningData;
  update: (data: LearningData) => void;
  onFinish: () => void;
  onScorecard?: () => void;
  onPlay?: (handoff: PlayHandoff) => void;
  restore?: {
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "endgame" }>;
  };
}) {
  const portrait = usePortraitPhone();
  const navigation = useLessonNavigation(visible, restore);
  const [category, setCategory] = useState<"all" | EndgameCategory>("all");
  const [id, setId] = useState(lessons[0].id),
    [hint, setHint] = useState(false),
    [message, setMessage] = useState(""),
    [fen, setFen] = useState(lessons[0].fen);
  const visibleLessons =
    category === "all"
      ? lessons
      : lessons.filter((l) => l.category === category);
  const lesson = visibleLessons.find((l) => l.id === id) ?? visibleLessons[0]!;
  useEffect(() => {
    if (!restore) return;
    const found = lessons.find((l) => l.id === restore.source.lessonId);
    if (!found) return;
    setCategory("all");
    setId(found.id);
    const position = resumeEndgameLesson(found, restore.source.fen);
    setStep(position.step);
    setFen(position.fen);
    setMessage(
      position.updated
        ? "This lesson was corrected. Restart from the verified position; your saved practice is unchanged."
        : "",
    );
    setHint(false);
  }, [restore?.nonce]);
  const lessonIdx = visibleLessons.findIndex((l) => l.id === lesson.id);
  const allIdx = lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = [
    ...lessons.slice(allIdx + 1),
    ...lessons.slice(0, allIdx),
  ].find((l) => !data.completed.includes(l.id));
  const [step, setStep] = useState(0);
  const line = [lesson.answer, ...(lesson.continuation ?? [])];
  const lessonTurn = new Chess(lesson.fen).turn();
  const position = new Chess(fen);
  const turnLabel = position.isCheckmate()
    ? "Checkmate"
    : position.isStalemate()
      ? "Stalemate"
      : `${position.turn() === "w" ? "White" : "Black"} to move`;
  const learnerStep = Math.floor(step / 2);
  function selectLesson(nextLesson: (typeof lessons)[number]) {
    setStep(0);
    setId(nextLesson.id);
    setFen(nextLesson.fen);
    setMessage("");
    setHint(false);
  }
  if (!navigation.studying)
    return (
      <LessonList
        title="Endgames"
        onBack={onBack}
        progress={`${data.completed.length} of ${lessons.length} lessons completed on this device.`}
        options={visibleLessons.map((l) => ({
          id: l.id,
          title: l.name,
          detail: l.categoryLabel,
          completed: data.completed.includes(l.id),
        }))}
        onSelect={(next) => {
          if (next !== id) selectLesson(lessons.find((l) => l.id === next)!);
          navigation.open(next);
        }}
      >
        <TabStrip
          className="lesson-filters"
          label="Endgame category"
          active={category}
          items={endgameCategories}
          onSelect={setCategory}
        />
      </LessonList>
    );
  return (
    <>
      <LearnHeading
        title={lesson.name}
        back={onScorecard ? "Return to training scorecard" : "Back to Endgames"}
        onBack={onScorecard ?? navigation.back}
        detail={`${lessonIdx + 1}/${visibleLessons.length}`}
      />
      <section className="learning-card learn-board-panel classroom-board">
        {!portrait && <p>{lesson.text}</p>}
        <p className="learn-turn">
          {turnLabel}
          {data.completed.includes(lesson.id) ? " · Completed ✓" : ""}
        </p>
        <TimedStudyBoard
          key={`board-${id}`}
          navigation={{
            index: lessonIdx,
            last: visibleLessons.length - 1,
            unit: "lesson",
            onNavigate: (index) => selectLesson(visibleLessons[index]),
          }}
          finished={step >= line.length}
          fen={fen}
          flipped={lessonTurn === "b"}
          onMove={
            step >= line.length
              ? undefined
              : (move) => {
                  if (
                    step === 0
                      ? !solvesLesson(lesson, move)
                      : line[step] !== move
                  ) {
                    setMessage(
                      lesson.stepFeedback?.[learnerStep] ??
                        "Try another legal move to achieve the objective.",
                    );
                    return;
                  }
                  const board = new Chess(fen);
                  board.move(move);
                  if (line[step + 1]) board.move(line[step + 1]);
                  setFen(board.fen());
                  const next = Math.min(step + 2, line.length);
                  setStep(next);
                  if (lesson.stepHints) setHint(false);
                  if (next === line.length) {
                    setMessage(
                      lesson.completionMessage ?? "Objective achieved.",
                    );
                    update({
                      ...data,
                      completed: [...new Set([...data.completed, id])],
                    });
                  } else
                    setMessage("Your opponent replied. Find the continuation.");
                }
          }
        />
        <p role="status">{message}</p>
        {portrait && (
          <details key={`idea-${id}`} className="learn-disclosure">
            <summary>Lesson idea</summary>
            <p>{lesson.text}</p>
          </details>
        )}
        {step >= line.length && (
          <NextActivity
            label={nextLesson?.name ?? "Championship training"}
            onClick={() => {
              if (nextLesson) {
                if (category !== "all" && nextLesson.category !== category) {
                  setCategory("all");
                }
                selectLesson(nextLesson);
              } else {
                onFinish();
              }
            }}
          />
        )}
        <LearnExerciseActions label="Endgame lesson actions">
          <button
            disabled={Boolean(lesson.stepHints) && step >= line.length}
            onClick={() => setHint(true)}
          >
            Lesson hint
          </button>
          <button
            onClick={() => {
              setStep(0);
              setFen(lesson.fen);
              setMessage("");
              setHint(false);
            }}
          >
            Restart lesson
          </button>
          {onPlay && (
            <button
              type="button"
              disabled={new Chess(fen).isGameOver()}
              onClick={() =>
                onPlay({
                  fen,
                  preferredSide: new Chess(lesson.fen).turn(),
                  sessionType: "position-practice",
                  practiceSource: {
                    kind: "endgame",
                    label: `Endgames · ${lesson.name}`,
                    lessonId: lesson.id,
                    fen,
                  },
                })
              }
            >
              Play vs Stockfish
            </button>
          )}
        </LearnExerciseActions>
        {hint && <p>{lesson.stepHints?.[learnerStep] ?? lesson.hint}</p>}
      </section>
    </>
  );
}
export type LearnTab =
  | "coordinates"
  | "home"
  | "coach"
  | "practice"
  | "endgames"
  | "openings"
  | "middlegames"
  | "championship"
  | "scorecard"
  | "pathway";

const learnActivities = [
  { id: "pathway", label: "Training pathway" },
  { id: "practice", label: "Practice" },
  { id: "coordinates", label: "Coordinates" },
  { id: "openings", label: "Openings" },
  { id: "middlegames", label: "Middlegames" },
  { id: "endgames", label: "Endgames" },
  { id: "championship", label: championshipTrainingTitle },
  { id: "master", label: "Grand Masters" },
  { id: "scorecard", label: "Training scorecard" },
] as const;

export function LearningHub({
  session,
  onSelect,
  onPlay,
  onReviewGame,
  tab,
  setTab,
  selectedOpening,
  onSelectOpening,
  visible,
  onBackFromCoach,
  restorePractice,
  onMissingSource,
}: {
  session: ReviewSession;
  onSelect: (ply: number) => void;
  onReviewGame: (pgn: string, ply: number) => void;
  onPlay: (handoff: PlayRequest) => void;
  tab: LearnTab;
  setTab: (tab: LearnTab) => void;
  selectedOpening: string | undefined;
  onSelectOpening: (id: string | undefined) => void;
  visible: boolean;
  onBackFromCoach?: () => void;
  restorePractice?: LearnRestoreRequest | null;
  onMissingSource?: (message: string) => void;
}) {
  const game = useMemo(() => parseGame(session.pgn), [session.pgn]);
  const [data, setData] = useState<LearningData>(emptyLearning),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [active, setActive] = useState<string | null>(null),
    [dueOnly, setDueOnly] = useState(false);
  const portrait = usePortraitPhone();
  const [reverseCoachBoard, setReverseCoachBoard] = useState(false);
  const [warmupEndAt, setWarmupEndAt] = useState<number | null>(null);
  const [warmupStats, setWarmupStats] = useState({ solved: 0, attempted: 0 });
  const [warmupNow, setWarmupNow] = useState(Date.now);
  const [openingPreview, setOpeningPreview] = useState<OpeningPreview>();
  const [scorecardTrack, setScorecardTrack] = usePreference<ScorecardTrack>(
    "chesslens-scorecard-track-v1",
    "rook-v1",
    isScorecardTrack,
    (msg) => setError(msg),
  );
  const [conversionTrack, setConversionTrack] =
    useState<TimedAssessmentTrack | null>(null);
  const [returnFromConversionPractice, setReturnFromConversionPractice] =
    useState(false);
  function selectScorecardTrack(track: DisplayScorecardTrack) {
    setConversionTrack(isScorecardTrack(track) ? null : track);
    if (isScorecardTrack(track)) setScorecardTrack(track);
  }
  const [scorecardCoaching, setScorecardCoaching] = useState(false);
  const [masterOrigin, setMasterOrigin] = useState<"home" | "practice">();
  const [comparing, setComparing] = useState(false);
  const [catalogue, setCatalogue] = useState(false);
  const [championshipRestore, setChampionshipRestore] = useState<{
    packId: string;
    checkpointId: string;
  }>();
  const [openingRestore, setOpeningRestore] = useState<OpeningRestoreRequest>();
  const [masterRestore, setMasterRestore] = useState<{
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "master-game" }>;
  }>();
  const [middlegameCompleted, setMiddlegameCompleted] = usePreference<string[]>(
    middlegameProgressKey,
    [],
    isMiddlegameProgress,
    (msg) => setError(msg),
  );
  const [middlegameRestore, setMiddlegameRestore] = useState<{
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "middlegame" }>;
  }>();
  const [endgameRestore, setEndgameRestore] = useState<{
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "endgame" }>;
  }>();
  const [coachRestore, setCoachRestore] = useState<{
    nonce: number;
    source: Extract<PlayPracticeSource, { kind: "coach" }>;
  }>();
  const handledRestore = useRef(0);
  const hubRef = useRef<HTMLDivElement>(null);
  const practicePosition = useRef<{
    scroll: number;
    trigger: HTMLElement | null;
  }>(null);
  const returningToPractice = useRef(false);
  useEffect(() => {
    if (!warmupEndAt) return;
    const tick = window.setInterval(() => {
      const now = Date.now();
      setWarmupNow(now);
      if (now >= warmupEndAt) setWarmupEndAt(null);
    }, 500);
    return () => window.clearInterval(tick);
  }, [warmupEndAt]);
  const [unsaved, setUnsaved] = useState<LearningData | null>(null);
  const [selected, setSelected] = useState(Math.max(1, session.ply));
  const enteredFromReview = !!onBackFromCoach;
  useEffect(() => {
    if (enteredFromReview && visible) {
      setSelected(Math.max(1, session.ply));
      setComparing(false);
    }
  }, [enteredFromReview, visible, session.ply]);
  useEffect(() => {
    loadLearning()
      .then((d) => {
        setData(d);
        setReady(true);
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(
    () => setSelected(Math.max(1, session.ply)),
    [session.ply, session.pgn],
  );
  useEffect(() => {
    if (!restorePractice || handledRestore.current === restorePractice.nonce)
      return;
    const src = restorePractice.source;
    if (src.kind === "coach" || (src.kind === "puzzle" && !ready)) return;
    handledRestore.current = restorePractice.nonce;
    if (src.kind === "championship") {
      setChampionshipRestore(src);
      return;
    }
    if (src.kind === "opening") {
      const found = masterOpenings.find((o) => o.id === src.openingId);
      setMasterOrigin(undefined);
      setComparing(false);
      if (!found) {
        onSelectOpening(undefined);
        setCatalogue(true);
        const msg =
          "The original opening lesson is no longer available. Opened Master Openings.";
        setNotice(msg);
        onMissingSource?.(msg);
        return;
      }
      onSelectOpening(found.id);
      setCatalogue(false);
      setOpeningRestore({ nonce: restorePractice.nonce, source: src });
      return;
    }
    if (src.kind === "master-game") {
      const found = masterGames.find((g) => g.id === src.gameId);
      setActive(null);
      setComparing(false);
      setMasterOrigin(src.origin ?? "practice");
      if (!found) {
        const msg =
          "The original master game is no longer available. Opened Grand Masters.";
        setNotice(msg);
        onMissingSource?.(msg);
        return;
      }
      setMasterRestore({ nonce: restorePractice.nonce, source: src });
      return;
    }
    if (src.kind === "middlegame") {
      const found = middlegameLessons.find((l) => l.id === src.lessonId);
      setMasterOrigin(undefined);
      setComparing(false);
      if (!found) {
        const msg =
          "The original middlegame lesson is no longer available. Opened Middlegame classroom.";
        setNotice(msg);
        onMissingSource?.(msg);
        return;
      }
      setMiddlegameRestore({ nonce: restorePractice.nonce, source: src });
      return;
    }
    if (src.kind === "endgame") {
      const assessment = timedAssessmentTrack(src);
      if (assessment) {
        setConversionTrack(assessment);
        return;
      }
      const found = lessons.find((l) => l.id === src.lessonId);
      setMasterOrigin(undefined);
      setComparing(false);
      if (!found) {
        const msg =
          "The original endgame lesson is no longer available. Opened Endgame classroom.";
        setNotice(msg);
        onMissingSource?.(msg);
        return;
      }
      setEndgameRestore({ nonce: restorePractice.nonce, source: src });
      return;
    }
    if (src.kind === "puzzle") {
      setMasterOrigin(undefined);
      setComparing(false);
      const found = data.puzzles.find((p) => p.id === src.puzzleId);
      if (!found) {
        setActive(null);
        const msg =
          "That saved practice drill is no longer on this device. Opened Practice.";
        setNotice(msg);
        onMissingSource?.(msg);
        return;
      }
      setActive(found.id);
      return;
    }
  }, [restorePractice, ready, data.puzzles]);
  // Apply the coached ply after review initialization, including Strict Mode
  // effect replay. Loading unrelated puzzles must not rewind the coach.
  useEffect(() => {
    if (restorePractice?.source.kind !== "coach") return;
    const { nonce, source } = restorePractice;
    setMasterOrigin(undefined);
    setSelected(Math.max(1, source.ply));
    setComparing(!!source.comparing);
    setCoachRestore({ nonce, source });
  }, [restorePractice]);
  async function update(next: LearningData) {
    if (!ready || busy) return false;
    setBusy(true);
    try {
      const stored = await editLearning(next, data);
      setData(stored);
      setUnsaved(null);
      setError("");
      return true;
    } catch {
      setError(
        "Learning progress could not be saved. Check browser storage and retry.",
      );
      setUnsaved(next);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const ply = Math.min(selected, game.moves.length),
    before = session.evaluations[ply - 1],
    move = game.moves[ply - 1];
  const moments = criticalMoments(game, session.evaluations);
  const after = session.evaluations[ply];
  const grade =
    before && after
      ? classify(before, after, uci(move), move.color === "w", {
          move,
          previous: session.evaluations[ply - 2],
        })
      : null;
  const explanation =
    tab === "coach" ? explainMove(game, ply, session.evaluations) : [];
  const observation =
    explanation.find((fact) =>
      /checkmate|answer the check|^It captures|^Castling/.test(fact),
    ) ||
    explanation.find((fact) => fact.startsWith("Your move matches")) ||
    explanation
      .find((fact) => fact.startsWith("The engine prefers"))
      ?.split(" Compare")[0] ||
    explanation[0];
  async function savePuzzle(retry: boolean) {
    if (!before || !legalLine(move.before, engineLine(before)).length) return;
    const id = move.before;
    const puzzle: Puzzle = {
      id,
      fen: move.before,
      pgn: session.pgn,
      ply,
      title: `${game.headers.White || "White"} – ${game.headers.Black || "Black"} · move ${Math.ceil(ply / 2)}`,
      before,
      attempts: 0,
      streak: 0,
      due: Date.now(),
    };
    if (!data.puzzles.some((p) => p.id === id)) {
      if (!(await update({ ...data, puzzles: [puzzle, ...data.puzzles] })))
        return;
    }
    setNotice("Position added to your practice collection.");
    if (retry) {
      setMasterOrigin(undefined);
      setActive(id);
      setTab("practice");
    }
  }
  async function syncMistakesFromLibrary() {
    if (!ready || busy) return;
    try {
      const savedGames = await listSavedGames();
      const existingIds = new Set(data.puzzles.map((p) => p.id));
      const harvested: Puzzle[] = [];
      for (const item of savedGames) {
        const parsed = parseGame(item.session.pgn);
        const crits = criticalMoments(parsed, item.session.evaluations);
        for (const cm of crits) {
          const ev = item.session.evaluations[cm.ply - 1];
          const mv = parsed.moves[cm.ply - 1];
          if (
            !ev ||
            !mv ||
            existingIds.has(mv.before) ||
            !legalLine(mv.before, engineLine(ev)).length
          )
            continue;
          existingIds.add(mv.before);
          harvested.push({
            id: mv.before,
            fen: mv.before,
            pgn: item.session.pgn,
            ply: cm.ply,
            title: `${item.name} · move ${Math.ceil(cm.ply / 2)}`,
            before: ev,
            attempts: 0,
            streak: 0,
            due: Date.now(),
          });
          if (harvested.length >= 12) break;
        }
        if (harvested.length >= 12) break;
      }
      if (!harvested.length) {
        setNotice(
          "No new analysed mistakes in your saved games. Analyse a game or save a position from Explain move.",
        );
        return;
      }
      if (
        await update({
          ...data,
          puzzles: [...harvested, ...data.puzzles],
        })
      ) {
        setNotice(
          `Added ${harvested.length} mistake drill${harvested.length === 1 ? "" : "s"} from your saved games.`,
        );
      }
    } catch {
      setError("Could not scan saved games for mistakes.");
    }
  }
  const duePuzzles = data.puzzles.filter((p) => p.due <= Date.now());
  const coordinates = useMemo(
    () => (tab === "home" && visible ? coordinateSummary() : ""),
    [tab, visible],
  );
  const activityDetails = {
    pathway: "Club to Master Study",
    coordinates,
    master: "Players & championships",
    practice: `${duePuzzles.length} due`,
    openings: `${masterOpenings.length} openings`,
    middlegames: `${middlegameCompleted.length} of ${middlegameLessons.length}`,
    championship: `${championshipPacks.length} games · ${championshipPacks.reduce((n, p) => n + p.checkpoints.length, 0)} positions`,
    scorecard: "Compare first moves before and after practice",
    endgames: `${data.completed.length} of ${lessons.length}`,
  };
  type PracticeTrack = "skills" | "tactics" | "forks";
  const [track, setTrack] = useState<PracticeTrack | null>(null);
  const puzzle = data.puzzles.find((p) => p.id === active);
  const nextPuzzle = duePuzzles.find((p) => p.id !== active);
  const opening = masterOpenings.find(({ id }) => id === selectedOpening);
  const screen =
    tab === "openings"
      ? catalogue || !opening
        ? "catalogue"
        : opening.id
      : tab === "coach" && comparing
        ? "comparison"
        : tab === "practice"
          ? masterOrigin
            ? "master-games"
            : puzzle
              ? "puzzle"
              : (track ?? "practice")
          : tab;

  useLayoutEffect(() => {
    if (!visible) return;
    if (
      screen === "practice" &&
      returningToPractice.current &&
      practicePosition.current
    ) {
      const { scroll, trigger } = practicePosition.current;
      returningToPractice.current = false;
      const frame = requestAnimationFrame(() => {
        window.scrollTo({ top: scroll, behavior: "instant" });
        const target = trigger?.isConnected
          ? trigger
          : trigger?.id
            ? document.getElementById(trigger.id)
            : null;
        target?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
    window.scrollTo(0, 0);
    hubRef.current
      ?.querySelector<HTMLElement>("h1:not([hidden] h1)")
      ?.focus({ preventScroll: true });
  }, [screen, visible]);

  function rememberPractice() {
    practicePosition.current = {
      scroll: window.scrollY,
      trigger:
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
    };
  }
  function startPuzzle(id: string) {
    rememberPractice();
    setActive(id);
  }
  function startTrack(next: PracticeTrack | "masters") {
    rememberPractice();
    if (next === "masters") setMasterOrigin("practice");
    else setTrack(next);
  }
  function returnToPractice() {
    returningToPractice.current = true;
    setTrack(null);
    setMasterOrigin(undefined);
    setActive(null);
  }

  function openActivity(next: LearnTab, resume = false) {
    setReturnFromConversionPractice(false);
    if (scorecardCoaching) setMasterRestore(undefined);
    setScorecardCoaching(false);
    setMiddlegameRestore(undefined);
    setEndgameRestore(undefined);
    setTab(next);
    setNotice("");
    setMasterOrigin(undefined);
    setComparing(false);
    setTrack(null);
    if (next === "practice") setActive(null);
    if (next === "openings") setCatalogue(!resume);
  }

  useHistoryBack(
    visible && tab !== "home" && !enteredFromReview,
    () => openActivity("home"),
    2,
  );
  useHistoryBack(
    visible && tab === "coach" && comparing,
    () => setComparing(false),
    3,
  );
  useHistoryBack(
    visible && tab === "practice" && !!(track || puzzle),
    returnToPractice,
    3,
  );
  useHistoryBack(
    visible && tab === "practice" && !!masterOrigin,
    () => {
      if (masterOrigin === "home") openActivity("home");
      else returnToPractice();
    },
    3,
  );

  return (
    <div className="learning-hub" ref={hubRef}>
      {tab === "home" ? (
        <div className="learn-home">
          <h1 tabIndex={-1}>Learn</h1>
          {opening && openingPreview?.id === opening.id && (
            <SurfacePanel
              className="learning-card learn-continue"
              aria-label="Continue opening lesson"
            >
              <div className="learn-thumbnail" aria-hidden="true" inert>
                <StudyBoard
                  fen={
                    openingPreview?.id === opening.id
                      ? openingPreview.fen
                      : opening.fens[0]
                  }
                  flipped={
                    openingPreview?.id === opening.id && openingPreview.flipped
                  }
                />
              </div>
              <div className="learn-continue-copy">
                <h2>{opening.name}</h2>
                <small>
                  {openingPreview?.id === opening.id
                    ? openingPreview.caption
                    : "Study line"}
                </small>
                <ActionButton
                  variant="primary"
                  onClick={() => openActivity("openings", true)}
                >
                  Continue
                </ActionButton>
              </div>
            </SurfacePanel>
          )}
          <nav className="learn-home-list" aria-label="Learning activities">
            {learnActivities.map(({ id, label }) => (
              <ActionButton
                key={id}
                className="learn-home-row"
                aria-labelledby={`learn-label-${id}`}
                aria-describedby={`learn-detail-${id}`}
                onClick={() => {
                  if (id === "master") {
                    openActivity("practice");
                    setMasterOrigin("home");
                  } else openActivity(id);
                }}
              >
                <span className="learn-row-icon" aria-hidden="true">
                  <GameIcon
                    name={
                      id === "middlegames"
                        ? "arrows"
                        : id === "championship"
                          ? "end"
                          : id === "master"
                            ? "coach"
                            : id === "scorecard" || id === "pathway"
                              ? "analyse"
                              : id
                    }
                  />
                </span>
                <span className="learn-home-row-copy">
                  <strong id={`learn-label-${id}`}>{label}</strong>
                  <small id={`learn-detail-${id}`}>{activityDetails[id]}</small>
                </span>
                <GameIcon name="next" />
              </ActionButton>
            ))}
          </nav>
        </div>
      ) : null}
      {(tab === "openings" || opening) && (
        <div hidden={tab !== "openings"}>
          <MasterOpenings
            onPlay={onPlay}
            onReviewGame={onReviewGame}
            selected={selectedOpening}
            onSelect={onSelectOpening}
            onPreview={setOpeningPreview}
            catalogue={catalogue}
            onCatalogue={setCatalogue}
            visible={visible && tab === "openings"}
            restore={openingRestore}
            onHome={() => openActivity("home")}
          />
        </div>
      )}
      {tab === "pathway" && (
        <TrainingPathway
          visible={visible}
          onBack={() => openActivity("home")}
          onAssessment={(track) => {
            selectScorecardTrack(track);
            openActivity("scorecard");
          }}
          onPractice={(destination) => {
            if (destination === "master") {
              openActivity("practice");
              setMasterOrigin("home");
            } else openActivity(destination);
          }}
        />
      )}
      {tab === "coordinates" && (
        <CoordinateTrainer
          visible={visible}
          onBack={() => openActivity("home")}
        />
      )}
      {tab === "middlegames" && (
        <MiddlegameClassroom
          visible={visible}
          completed={middlegameCompleted}
          onComplete={setMiddlegameCompleted}
          onBack={() => openActivity("home")}
          onFinish={() => openActivity("endgames")}
          onPlay={onPlay}
          restore={middlegameRestore}
        />
      )}
      {tab === "championship" && (
        <ChampionshipTraining
          visible={visible}
          onBack={() => openActivity("home")}
          onReviewGame={onReviewGame}
          onPlay={onPlay}
          restore={championshipRestore}
          onRestoreHandled={() => setChampionshipRestore(undefined)}
          onScorecard={() => openActivity("scorecard")}
        />
      )}
      {tab === "scorecard" && conversionTrack && (
        <ConversionScorecard
          key={conversionTrack}
          track={conversionTrack}
          visible={visible}
          onBack={() => openActivity("home")}
          onTrack={selectScorecardTrack}
          onPlay={(session) => onPlay({ session })}
          onTrain={() => {
            const lesson = lessons.find(
              (l) =>
                l.id ===
                (conversionTrack === "defence"
                  ? "philidor-back-rank-switch"
                  : "lucena-full-bridge"),
            );
            if (!lesson) return;
            openActivity("endgames");
            setReturnFromConversionPractice(true);
            setEndgameRestore({
              nonce: Date.now(),
              source: {
                kind: "endgame",
                label: lesson.name,
                lessonId: lesson.id,
                fen: lesson.fen,
              },
            });
          }}
        />
      )}
      {tab === "scorecard" && !conversionTrack && (
        <TrainingScorecard
          key={scorecardTrack}
          track={scorecardTrack}
          onTrack={selectScorecardTrack}
          onDefenseTrain={(gameId) => {
            const game = masterGames.find((g) => g.id === gameId);
            if (!game) return;
            openActivity("practice");
            setScorecardCoaching(true);
            setMasterOrigin("home");
            setMasterRestore({
              nonce: Date.now(),
              source: {
                kind: "master-game",
                label: game.title,
                gameId,
                pointIdx: 0,
                origin: "home",
              },
            });
          }}
          onBack={() => openActivity("home")}
          onTrain={() => {
            const firstEndgame = championshipSource.checkpoints.find(
              (point) => point.phase === "Endgame",
            );
            if (firstEndgame)
              setChampionshipRestore({
                packId: championshipSource.id,
                checkpointId: firstEndgame.id,
              });
            openActivity("championship");
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {unsaved && (
        <button disabled={busy} onClick={() => void update(unsaved)}>
          Retry saving progress
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
      {!ready && !error && <p>Loading learning progress…</p>}
      <fieldset disabled={!ready || busy} className="learning-content">
        {tab === "coach" && (
          <>
            <div hidden={comparing}>
              <LearnHeading
                title="Explain move"
                back={onBackFromCoach ? "Back to Review" : "Back to Learn"}
                onBack={onBackFromCoach ?? (() => openActivity("home"))}
              />
              <section className="learning-card coach-overview">
                <div className="coach-studio">
                  <div className="coach-board-pane">
                    <LearnBoardPanel>
                      <StudyBoard
                        fen={move ? move.after : game.fens[ply]}
                        last={move}
                        flipped={(move?.color === "b") !== reverseCoachBoard}
                        label="Coached move board"
                      />
                      <LearnBoardControls
                        flipped={(move?.color === "b") !== reverseCoachBoard}
                        onFlip={() => setReverseCoachBoard(!reverseCoachBoard)}
                        onReview={() => onSelect(ply)}
                        navigation={{
                          index: ply,
                          first: 1,
                          last: game.moves.length,
                          labels: game.moves.map(moveLabel),
                          onNavigate: setSelected,
                        }}
                      />
                    </LearnBoardPanel>
                    <div className="coach-move-stepper board-controls board-action-row">
                      {moments.length > 0 && (
                        <button
                          type="button"
                          className="coach-next-critical"
                          onClick={() => {
                            const nextCrit =
                              moments.find((m) => m.ply > ply) ?? moments[0];
                            setSelected(nextCrit.ply);
                          }}
                        >
                          Next critical
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="coach-copy-pane">
                    <h2>{move?.san}</h2>
                    {!grade && <small>Classification pending</small>}
                    {grade && (
                      <div
                        className={`badge coach-grade ${grade.toLowerCase()}`}
                      >
                        <MoveGradeIcon grade={grade} /> {grade}
                      </div>
                    )}
                    <p className="coach-observation">{observation}</p>
                    <details className="learn-disclosure">
                      <summary>Move evidence</summary>
                      {explanation
                        .filter((fact) => fact !== observation)
                        .map((fact, i) => (
                          <p key={i}>{fact}</p>
                        ))}
                      <small>
                        {before
                          ? `Saved engine depth ${before.depth}; evaluation perspective is White.`
                          : "Engine analysis is still needed."}
                      </small>
                    </details>
                    <div className="learning-actions">
                      <ActionButton
                        variant="primary"
                        onClick={() => setComparing(true)}
                      >
                        Compare moves
                      </ActionButton>
                      <button
                        disabled={!before?.best}
                        onClick={() => savePuzzle(true)}
                      >
                        Retry this position
                      </button>
                      <details className="learn-disclosure">
                        <summary>More options</summary>
                        <button
                          disabled={!before?.best}
                          onClick={() => savePuzzle(false)}
                        >
                          Save for practice
                        </button>
                        {move && (
                          <button
                            type="button"
                            disabled={new Chess(move.before).isGameOver()}
                            onClick={() =>
                              onPlay({
                                fen: move.before,
                                preferredSide: move.color,
                                sessionType: "position-practice",
                                priorFen: game.fens[0],
                                priorMoves:
                                  ply > 1
                                    ? game.moves.slice(0, ply - 1).map(uci)
                                    : undefined,
                                practiceSource: {
                                  kind: "coach",
                                  label: `Explain move · before ${Math.ceil(ply / 2)}${move.color === "w" ? "." : "…"} ${move.san}`,
                                  pgn: session.pgn,
                                  ply,
                                  comparing: false,
                                  fromReview: enteredFromReview,
                                },
                              })
                            }
                          >
                            Play vs Stockfish
                          </button>
                        )}
                      </details>
                    </div>
                  </div>
                </div>
              </section>
              <details className="learning-card">
                <summary>Critical moments</summary>
                <p>
                  Ranked by expected-score loss.{" "}
                  {
                    game.moves.filter(
                      (_, i) =>
                        session.evaluations[i] && session.evaluations[i + 1],
                    ).length
                  }
                  /{game.moves.length} moves analysed.
                </p>
                {moments.length ? (
                  <div className="moment-list">
                    {moments.map((m) => (
                      <button
                        key={m.ply}
                        aria-pressed={ply === m.ply}
                        onClick={() => setSelected(m.ply)}
                      >
                        <strong>
                          {Math.ceil(m.ply / 2)}
                          {m.move.color === "w" ? "." : "…"} {m.move.san}
                        </strong>{" "}
                        {m.label}{" "}
                        <small>
                          −{(m.loss * 100).toFixed(1)} points · {m.phase}
                        </small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>No critical moments found in the available analysis.</p>
                )}
              </details>
              <details className="learn-disclosure">
                <summary>Opening explorer</summary>
                <OpeningExplorer game={game} ply={ply} />
              </details>
              <details className="learn-disclosure">
                <summary>Deeper analysis</summary>
                <DeepReview key={session.pgn} session={session} />
              </details>
            </div>
            <div hidden={!comparing}>
              <LearnHeading
                title="Compare variations"
                back="Back to Explain move"
                onBack={() => setComparing(false)}
              />
              <Comparison
                key={`${session.pgn}:${ply}`}
                game={game}
                ply={ply}
                evaluations={session.evaluations}
                pgn={session.pgn}
                fromReview={enteredFromReview}
                onPlay={onPlay}
                restore={coachRestore}
                onReview={() => onSelect(ply)}
              />
            </div>
          </>
        )}
        {tab === "practice" && masterOrigin && (
          <MasterGamesSection
            onPlay={onPlay}
            onReviewGame={onReviewGame}
            origin={masterOrigin}
            restore={masterRestore}
            onDefenseScorecard={() => {
              setConversionTrack(null);
              setScorecardTrack("check-evasion-v1");
              openActivity("scorecard");
            }}
            onReturnToScorecard={
              scorecardCoaching ? () => openActivity("scorecard") : undefined
            }
            visible={visible}
            back={
              masterOrigin === "home" ? "Back to Learn" : "Back to Practice"
            }
            onBack={
              masterOrigin === "home"
                ? () => openActivity("home")
                : returnToPractice
            }
          />
        )}
        {tab === "practice" && !masterOrigin && (
          <>
            {puzzle && (
              <Exercise
                key={puzzle.id}
                nextActivity={
                  warmupEndAt
                    ? undefined
                    : nextPuzzle
                      ? {
                          label: "Due puzzle",
                          onClick: () => {
                            setActive(nextPuzzle.id);
                            window.scrollTo(0, 0);
                          },
                        }
                      : {
                          label: "Endgame classroom",
                          onClick: () => openActivity("endgames"),
                        }
                }
                puzzle={puzzle}
                onReviewGame={onReviewGame}
                options={session.options}
                analysisRunning={session.running}
                onPlay={onPlay}
                onBack={returnToPractice}
                onRecord={(assisted) => {
                  void update({
                    ...data,
                    puzzles: data.puzzles.map((p) =>
                      p.id === puzzle.id
                        ? {
                            ...p,
                            attempts: p.attempts + 1,
                            history: [
                              ...(p.history || []),
                              {
                                at: Date.now(),
                                assisted,
                                id: crypto.randomUUID(),
                              },
                            ].slice(-500),
                            ...nextPractice(p.streak, assisted),
                          }
                        : p,
                    ),
                  });
                  if (warmupEndAt) {
                    setWarmupStats((s) => ({
                      solved: s.solved + (assisted ? 0 : 1),
                      attempted: s.attempted + 1,
                    }));
                    const index = data.puzzles.findIndex(
                      (p) => p.id === puzzle.id,
                    );
                    if (data.puzzles.length > 1)
                      setActive(
                        data.puzzles[(index + 1) % data.puzzles.length].id,
                      );
                  }
                }}
              />
            )}
            {puzzle && warmupEndAt && (
              <div className="learning-actions">
                <span>
                  {Math.max(0, Math.ceil((warmupEndAt - warmupNow) / 1000))}s
                  left · {warmupStats.solved}/{warmupStats.attempted} solved
                </span>
                <ActionButton onClick={() => setWarmupEndAt(null)}>
                  End warmup
                </ActionButton>
              </div>
            )}
            {track &&
              !puzzle &&
              (track === "tactics" ? (
                <AdvancedTactics
                  visible={visible}
                  onBack={returnToPractice}
                  onPlay={onPlay}
                />
              ) : (
                <StarterSkills
                  visible={visible}
                  onBack={returnToPractice}
                  quickStart={track === "forks"}
                />
              ))}
            <div hidden={!!puzzle || !!track}>
              <LearnHeading
                title="Practice"
                back="Back to Learn"
                onBack={() => openActivity("home")}
              />
              <section className="learning-card warmup-hero-card practice-launcher">
                <h2>
                  {duePuzzles.length
                    ? `${duePuzzles.length} ${duePuzzles.length === 1 ? "drill" : "drills"} due`
                    : data.puzzles.length
                      ? "Practice drills"
                      : "Start with a knight fork"}
                </h2>
                <p className="muted">
                  {warmupEndAt
                    ? `Warmup active · ${Math.max(0, Math.ceil((warmupEndAt - warmupNow) / 1000))}s left · Score ${warmupStats.solved}/${warmupStats.attempted}`
                    : !data.puzzles.length
                      ? "Find a double attack, then try the position from the other side."
                      : null}
                </p>
                <div className="practice-start-actions">
                  <ActionButton
                    variant="primary"
                    onClick={() =>
                      data.puzzles.length
                        ? startPuzzle((duePuzzles[0] ?? data.puzzles[0]).id)
                        : startTrack("forks")
                    }
                  >
                    Start practice
                  </ActionButton>
                  <ActionGroup
                    className="practice-secondary-actions"
                    aria-label="Other ways to practise"
                  >
                    <ActionButton
                      disabled={!data.puzzles.length}
                      onClick={() => {
                        if (warmupEndAt) {
                          setWarmupEndAt(null);
                          return;
                        }
                        const first = duePuzzles[0] || data.puzzles[0];
                        if (!first) return;
                        setWarmupStats({ solved: 0, attempted: 0 });
                        setWarmupEndAt(Date.now() + 180_000);
                        setWarmupNow(Date.now());
                        startPuzzle(first.id);
                      }}
                    >
                      {warmupEndAt ? "End warmup" : "Start 3-min warmup"}
                    </ActionButton>
                    <ActionButton
                      onClick={() => void syncMistakesFromLibrary()}
                    >
                      Build drills from saved games
                    </ActionButton>
                  </ActionGroup>
                </div>
                {portrait && !data.puzzles.length && (
                  <small className="muted">
                    Save a position or build drills to unlock warmup.
                  </small>
                )}
              </section>
              <nav
                className="learn-home practice-paths"
                aria-label="Practice activities"
              >
                {(
                  [
                    [
                      "skills",
                      "Starter skills",
                      "practice",
                      skillPacks.length + " skills · Both colours",
                    ],
                    [
                      "tactics",
                      "Advanced tactics",
                      "analyse",
                      advancedTactics.length +
                        " challenges · Brilliant moves & GM motifs",
                    ],
                    [
                      "masters",
                      "Grand Masters",
                      "coach",
                      "Guess the move · Replay games",
                    ],
                  ] as const
                ).map(([id, label, icon, detail]) => (
                  <ActionButton
                    key={id}
                    id={"practice-" + id}
                    className="learn-home-row"
                    aria-label={label}
                    onClick={() => startTrack(id)}
                  >
                    <span className="learn-row-icon">
                      <GameIcon name={icon} />
                    </span>
                    <span className="learn-home-row-copy">
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <GameIcon name="next" />
                  </ActionButton>
                ))}
              </nav>
              <section
                className="learning-card practice-queue"
                aria-labelledby="practice-queue-title"
              >
                <div className="practice-queue-heading">
                  <h2 id="practice-queue-title">Practice from your games</h2>
                  {(!portrait || data.puzzles.length > 0) && (
                    <label>
                      <input
                        type="checkbox"
                        checked={dueOnly}
                        onChange={(e) => setDueOnly(e.target.checked)}
                      />{" "}
                      Due now only
                    </label>
                  )}
                </div>
                {!data.puzzles.length && (
                  <p>
                    Use Save for practice in Review’s Explain move to add a
                    position here.
                  </p>
                )}
                <div className="practice-list">
                  {data.puzzles
                    .filter((p) => !dueOnly || p.due <= Date.now())
                    .map((p, i) => (
                      <article key={p.id}>
                        <ActionButton
                          className="practice-queue-start"
                          onClick={() => startPuzzle(p.id)}
                        >
                          <ListNumber position={i + 1} />
                          {p.title}
                        </ActionButton>
                        <small>
                          Streak {p.streak} · {p.attempts}{" "}
                          {p.attempts === 1 ? "attempt" : "attempts"} ·{" "}
                          {p.due <= Date.now()
                            ? "Due now"
                            : `Due ${new Date(p.due).toLocaleDateString()}`}
                        </small>
                        <ActionButton
                          className="practice-queue-delete"
                          aria-label={`Delete ${p.title}`}
                          onClick={() => {
                            void update({
                              ...data,
                              puzzles: data.puzzles.filter(
                                (q) => q.id !== p.id,
                              ),
                            });
                            if (active === p.id) setActive(null);
                          }}
                        >
                          <GameIcon name="delete" />
                        </ActionButton>
                      </article>
                    ))}
                </div>
              </section>
              <PracticeProgress data={data} />
            </div>
          </>
        )}
        {tab === "endgames" && (
          <Endgames
            visible={visible}
            onBack={() =>
              openActivity(returnFromConversionPractice ? "scorecard" : "home")
            }
            onFinish={() =>
              openActivity(
                returnFromConversionPractice ? "scorecard" : "championship",
              )
            }
            data={data}
            update={(next) => void update(next)}
            onPlay={onPlay}
            restore={endgameRestore}
            onScorecard={
              returnFromConversionPractice
                ? () => openActivity("scorecard")
                : undefined
            }
          />
        )}
      </fieldset>
    </div>
  );
}
export function WeaknessDashboard({
  onGames,
  onOpen,
  currentPlayers = [],
  preferredPlayer = "",
}: {
  onOpen: (session: ReviewSession) => void;
  onGames?: () => void;
  currentPlayers?: string[];
  preferredPlayer?: string;
}) {
  const [saved, setSaved] = useState<SavedGame[]>([]),
    [player, setPlayer] = usePreference(
      "chesslens-dashboard-player",
      "",
      isDraft,
      (message) => setError(message),
    ),
    [error, setError] = useState(""),
    [timeClass, setTimeClass] = usePreference(
      "chesslens-dashboard-time",
      "all",
      isDraft,
      (message) => setError(message),
    ),
    [phaseFilter, setPhaseFilter] = usePreference(
      "chesslens-dashboard-phase",
      "all",
      isDraft,
      (message) => setError(message),
    );
  useEffect(() => {
    listSavedGames()
      .then(setSaved)
      .catch(() => setError("Saved games could not be loaded."));
    const refresh = () =>
      listSavedGames()
        .then(setSaved)
        .catch(() => {});
    window.addEventListener("chesslens-library-changed", refresh);
    return () =>
      window.removeEventListener("chesslens-library-changed", refresh);
  }, []);

  const [games, setGames] = useState<PatternGame[]>([]);
  const [preparing, setPreparing] = useState(false);
  useEffect(() => {
    setPreparing(true);
    const worker = new Worker(
      new URL("./patterns.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) => {
      if (e.data.error) setError(e.data.error);
      else setGames(e.data.games);
      setPreparing(false);
    };
    worker.onerror = () => {
      setError("Could not prepare game patterns.");
      setPreparing(false);
    };
    worker.postMessage(saved);
    return () => worker.terminate();
  }, [saved]);
  const names = [
    ...new Set(
      games
        .flatMap(({ game }) => [game.headers.White, game.headers.Black])
        .filter((n) => n && n !== "?"),
    ),
  ].sort();
  const selected = player || names[0] || "";

  const [colour, setColour] = usePreference(
    "chesslens-dashboard-colour",
    "all",
    isDraft,
    (message) => setError(message),
  );
  const [since, setSince] = usePreference(
    "chesslens-dashboard-since",
    "",
    isDraft,
    (message) => setError(message),
  );
  const [engineFilter, setEngineFilter] = usePreference(
    "chesslens-dashboard-engine",
    "all",
    isDraft,
    (message) => setError(message),
  );
  const [includePractice, setIncludePractice] = useState(false);
  const engineNames = [
    ...new Map(
      saved.map((s) => [
        s.session.options.engine.id,
        s.session.options.engine.name,
      ]),
    ).entries(),
  ];
  const excludedPracticeCount = games.filter(
    (entry) =>
      isPositionPracticeGame(entry) &&
      [entry.game.headers.White, entry.game.headers.Black].some(
        (n) => n?.toLowerCase() === selected.toLowerCase(),
      ),
  ).length;
  // Apply time class and position-practice exclusion filters
  const filteredGames = games.filter(
    (entry) =>
      (includePractice || !isPositionPracticeGame(entry)) &&
      [entry.game.headers.White, entry.game.headers.Black].some(
        (n) => n?.toLowerCase() === selected.toLowerCase(),
      ) &&
      (timeClass === "all" || entry.saved.timeClass === timeClass) &&
      (engineFilter === "all" ||
        entry.saved.session.options.engine.id === engineFilter) &&
      (colour === "all" ||
        entry.game.headers[
          colour === "w" ? "White" : "Black"
        ]?.toLowerCase() === selected.toLowerCase()) &&
      (!since ||
        (playedDate(entry.saved, entry.game.headers) !== null &&
          playedDate(entry.saved, entry.game.headers)! >= Date.parse(since))),
  );

  const analysed = filteredGames.flatMap(({ saved: s, game, phases }) =>
    game.moves.flatMap((move, i) =>
      game.headers[move.color === "w" ? "White" : "Black"]?.toLowerCase() ===
        selected.toLowerCase() &&
      s.session.evaluations[i] &&
      s.session.evaluations[i + 1]
        ? [{ saved: s, game, move, ply: i + 1, phase: phases[i] }]
        : [],
    ),
  );

  const allMoments = filteredGames.flatMap(
    ({ saved: s, game, moments: prepared }) =>
      prepared
        .filter(
          (m) =>
            game.headers[
              m.move.color === "w" ? "White" : "Black"
            ]?.toLowerCase() === selected.toLowerCase(),
        )
        .map((m) => ({ ...m, saved: s, game })),
  );

  const moments =
    phaseFilter === "all"
      ? allMoments
      : allMoments.filter((m) => m.phase === phaseFilter);

  // Mistake type breakdown using classify
  const gradeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredGames.forEach(({ saved: s, game }) => {
      game.moves.forEach((move, i) => {
        if (
          game.headers[
            move.color === "w" ? "White" : "Black"
          ]?.toLowerCase() !== selected.toLowerCase()
        )
          return;
        const before = s.session.evaluations[i];
        const after = s.session.evaluations[i + 1];
        if (!before || !after) return;
        const g = classify(before, after, uci(move), move.color === "w", {
          move,
          previous: s.session.evaluations[i - 1],
        });
        if (g) counts[g] = (counts[g] || 0) + 1;
      });
    });
    return counts;
  }, [filteredGames, selected]);

  // Opening patterns: group by ECO prefix
  const openingPatterns = useMemo(() => {
    const eco: Record<string, { name: string; count: number }> = {};
    allMoments.forEach((m) => {
      const code = (m.game.headers.ECO || "").slice(0, 3);
      if (!code) return;
      const name = m.game.headers.Opening || code;
      if (!eco[code]) eco[code] = { name, count: 0 };
      eco[code].count++;
    });
    return Object.entries(eco)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3);
  }, [allMoments]);

  // Recent vs historical mistake rate
  const trendData = useMemo(() => {
    const sorted = filteredGames
      .filter(
        (a) =>
          playedDate(a.saved, a.game.headers) !== null &&
          a.game.moves.some(
            (m, i) =>
              a.game.headers[
                m.color === "w" ? "White" : "Black"
              ]?.toLowerCase() === selected.toLowerCase() &&
              a.saved.session.evaluations[i] &&
              a.saved.session.evaluations[i + 1],
          ),
      )
      .sort(
        (a, b) =>
          playedDate(a.saved, a.game.headers)! -
          playedDate(b.saved, b.game.headers)!,
      );
    const half = Math.floor(sorted.length / 2);
    const calc = (slice: typeof sorted) => {
      const totalAnalysed = slice.reduce(
        (acc, { saved: s, game }) =>
          acc +
          game.moves.filter(
            (m, i) =>
              game.headers[
                m.color === "w" ? "White" : "Black"
              ]?.toLowerCase() === selected.toLowerCase() &&
              s.session.evaluations[i] &&
              s.session.evaluations[i + 1],
          ).length,
        0,
      );
      const totalCritical = slice.reduce(
        (acc, { game, moments }) =>
          acc +
          moments.filter(
            (m) =>
              game.headers[
                m.move.color === "w" ? "White" : "Black"
              ]?.toLowerCase() === selected.toLowerCase(),
          ).length,
        0,
      );
      return totalAnalysed > 0 ? totalCritical / totalAnalysed : null;
    };
    return {
      older: half > 0 ? calc(sorted.slice(0, half)) : null,
      recent: half > 0 ? calc(sorted.slice(half)) : null,
      totalGames: sorted.length,
    };
  }, [filteredGames, selected]);

  const recurring = recurringPositions(moments);
  function exportReport() {
    const lines = [
      `# ChessLens Weakness Report — ${selected}`,
      `Generated: ${new Date().toLocaleString()}`,
      `Scoring model: ${REVIEW_MODEL} (fixed-strength, not an Elo model)`,
      `Matching games: ${filteredGames.length} (time class: ${timeClass})`,
      `Games with analysed player moves: ${new Set(analysed.map((a) => a.saved.id)).size}`,
      `Analysed player moves: ${analysed.length}`,
      "",
      "Filters: colour=" +
        colour +
        ", played since=" +
        (since || "all") +
        ", engine=" +
        engineFilter +
        ", phase=" +
        phaseFilter,
      "## Mistake breakdown",
      ...[
        "Blunder",
        "Mistake",
        "Inaccuracy",
        "Good",
        "Excellent",
        "Best",
        "Great",
        "Brilliant",
        "Miss",
      ].map((g) => `- ${g}: ${gradeCounts[g] || 0}`),
      "",
      "## Phase breakdown",
      ...["Opening", "Middlegame", "Endgame"].map((p) => {
        const count = analysed.filter((a) => a.phase === p).length;
        const errors = allMoments.filter((m) => m.phase === p).length;
        return `- ${p}: ${errors} critical / ${count} analysed`;
      }),
      "",
      "## Opening patterns (top 3)",
      ...openingPatterns.map(
        ([code, { name, count }]) =>
          `- ${code} ${name}: ${count} critical moments`,
      ),
      "",
      "## Repeated positions across distinct games",
      ...recurring.map((r) => r.evidence.length + " games: " + r.fen),
      "",
      "## Top critical moments",
      ...moments
        .sort((a, b) => b.loss - a.loss)
        .slice(0, 10)
        .map(
          (m) =>
            `- ${m.saved.name} · ${m.move.san} · ${m.label} (−${(m.loss * 100).toFixed(1)} pts, ${m.phase})`,
        ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chesslens-weakness-${selected || "report"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const forcing = moments.filter((m) => {
    const reply = legalLine(
      m.move.after,
      engineLine(m.saved.session.evaluations[m.ply]),
    )[0];
    return reply && /[x+#]/.test(reply.san);
  }).length;

  return (
    <section
      className="panel learning-card weakness-dashboard"
      aria-label="Personal weakness dashboard"
    >
      {selected && (
        <p className="history-scope" aria-label="Historical insight scope">
          Historical insights for <strong>{selected}</strong>, across the saved
          games matching the filters below.{" "}
          {currentPlayers.length > 0 &&
            !currentPlayers.some(
              (p) => p.toLowerCase() === selected.toLowerCase(),
            ) && (
              <>
                This is a different player from the current review.{" "}
                <button
                  onClick={() =>
                    setPlayer(
                      currentPlayers.find(
                        (p) =>
                          p.toLowerCase() === preferredPlayer.toLowerCase(),
                      ) || currentPlayers[0],
                    )
                  }
                >
                  Use current-game player
                </button>
              </>
            )}
        </p>
      )}
      {preparing && <p role="status">Preparing patterns from saved games...</p>}
      {error && <p role="alert">{error}</p>}
      {!names.length ? (
        <>
          <p>
            Save analysed games with player names to start tracking patterns.
          </p>
          {onGames && (
            <ActionButton variant="primary" onClick={onGames}>
              Browse games
            </ActionButton>
          )}
        </>
      ) : (
        <>
          <div className="weakness-controls">
            <label>
              Colour{" "}
              <select
                value={colour}
                onChange={(e) => setColour(e.target.value)}
              >
                <option value="all">Both</option>
                <option value="w">White</option>
                <option value="b">Black</option>
              </select>
            </label>
            <label>
              Played since{" "}
              <input
                type="date"
                value={since}
                onChange={(e) => setSince(e.target.value)}
              />
            </label>
            <label>
              Engine{" "}
              <select
                value={engineFilter}
                onChange={(e) => setEngineFilter(e.target.value)}
              >
                <option value="all">All engines</option>
                {engineNames.map(([id, name]) => (
                  <option value={id} key={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Player{" "}
              <select
                aria-label="Dashboard player"
                value={selected}
                onChange={(e) => setPlayer(e.target.value)}
              >
                {names.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Time class{" "}
              <select
                value={timeClass}
                onChange={(e) => setTimeClass(e.target.value)}
              >
                {["all", "bullet", "blitz", "rapid", "daily"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Phase{" "}
              <select
                value={phaseFilter}
                onChange={(e) => setPhaseFilter(e.target.value)}
              >
                <option value="all">All phases</option>
                <option value="Opening">Opening</option>
                <option value="Middlegame">Middlegame</option>
                <option value="Endgame">Endgame</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={includePractice}
                onChange={(e) => setIncludePractice(e.target.checked)}
              />{" "}
              Include position practice
            </label>
          </div>
          {excludedPracticeCount > 0 && !includePractice && (
            <p className="muted">
              {excludedPracticeCount} position-practice{" "}
              {excludedPracticeCount === 1 ? "game" : "games"} excluded from
              opening results and full-game trends by default.
            </p>
          )}
          <p>
            {analysed.length} analysed moves across{" "}
            {new Set(analysed.map((a) => a.saved.id)).size} games
            {filteredGames.length !== games.length
              ? ` (${filteredGames.length} of ${games.length} games match filter)`
              : ""}
            .
            {filteredGames.reduce(
              (sum, a) =>
                sum +
                a.game.moves.filter(
                  (m) =>
                    a.game.headers[
                      m.color === "w" ? "White" : "Black"
                    ]?.toLowerCase() === selected.toLowerCase(),
                ).length,
              0,
            )}{" "}
            total player moves in matching games. Small samples can be
            misleading. Mixed engines and search depths can affect comparisons.
          </p>

          <LibraryInsights
            games={filteredGames}
            player={selected}
            includePractice={includePractice}
            onOpen={onOpen}
          />
          {/* Mistake type breakdown */}
          <section aria-label="Mistake breakdown">
            <h3>Mistake breakdown</h3>
            <div className="weakness-grade-grid">
              {[
                ["Blunder", "blunder"],
                ["Mistake", "mistake"],
                ["Inaccuracy", "inaccuracy"],
                ["Miss", "miss"],
                ["Good", "good"],
                ["Excellent", "excellent"],
                ["Best", "best"],
                ["Great", "great"],
                ["Brilliant", "brilliant"],
              ].map(([label, cls]) => (
                <div key={label} className={`weakness-grade-item grade-${cls}`}>
                  <strong>{gradeCounts[label] || 0}</strong>
                  <small>{label}</small>
                </div>
              ))}
            </div>
          </section>

          {/* Phase breakdown */}
          <section aria-label="Phase breakdown">
            <h3>By game phase</h3>
            <div className="weakness-grid">
              {["Opening", "Middlegame", "Endgame"].map((p) => {
                const count = analysed.filter((a) => a.phase === p).length,
                  errors = allMoments.filter((m) => m.phase === p).length;
                return (
                  <article
                    key={p}
                    className={phaseFilter === p ? "weakness-phase-active" : ""}
                  >
                    <h4>{p}</h4>
                    <strong>
                      {errors} / {count}
                    </strong>
                    <p>Critical / analysed moves</p>
                    {count > 0 && (
                      <div className="weakness-bar">
                        <div
                          style={{
                            width: `${Math.min(100, (errors / Math.max(count, 1)) * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Opening patterns */}
          {openingPatterns.length > 0 && (
            <section aria-label="Opening patterns">
              <h3>Openings with most critical moments</h3>
              <ul className="weakness-opening-list">
                {openingPatterns.map(([code, { name, count }]) => (
                  <li key={code}>
                    <strong>{code}</strong>{" "}
                    <span>{name !== code ? name : "Unknown opening"}</span>
                    <span className="weakness-count">
                      {count} critical moment{count !== 1 ? "s" : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <small>Based on ECO codes in saved game headers.</small>
            </section>
          )}

          {/* Recent vs historical trend */}
          {trendData.totalGames >= 4 && (
            <section aria-label="Improvement trend">
              <h3>Recent vs. earlier mistake rate</h3>
              {trendData.older !== null && trendData.recent !== null ? (
                <>
                  <div className="weakness-trend">
                    <div>
                      <small>Earlier games</small>
                      <strong>{(trendData.older * 100).toFixed(1)}%</strong>
                      <small>critical/analysed</small>
                    </div>
                    <div className="weakness-trend-arrow">
                      {trendData.recent < trendData.older
                        ? "↓ Improving"
                        : trendData.recent > trendData.older
                          ? "↑ More errors recently"
                          : "→ Steady"}
                    </div>
                    <div>
                      <small>Recent games</small>
                      <strong>{(trendData.recent * 100).toFixed(1)}%</strong>
                      <small>critical/analysed</small>
                    </div>
                  </div>
                  <small>
                    Based on {trendData.totalGames} games split into two halves
                    by date played (undated games excluded). Small samples may
                    not reflect actual progress.
                  </small>
                </>
              ) : (
                <p>Need at least 4 games to show trend.</p>
              )}
            </section>
          )}

          {/* Tactics indicators */}
          <p>
            Tactics indicator: {forcing} critical moves allow an engine reply
            with a capture or check. Phase labels use material and move count.
          </p>

          <section aria-label="Recurring mistakes">
            <h3>Repeated mistakes in the same position</h3>
            <p>
              Positions with an engine-measured loss in at least two distinct
              games. Repeated positions are evidence to practise, not a
              diagnosis of a tactical theme.
            </p>
            {!recurring.length && (
              <p>
                No recurring positions found in the analysed games matching
                these filters.
              </p>
            )}
            {recurring.slice(0, 10).map((r) => (
              <article key={r.fen}>
                <strong>{r.evidence.length} games with a critical move</strong>
                <div className="moment-list">
                  {r.evidence.slice(0, 5).map((m) => (
                    <button
                      key={m.saved.id}
                      onClick={() =>
                        onOpen({
                          ...m.saved.session,
                          ply: m.ply,
                          view: "review",
                          branch: null,
                          branchMove: null,
                          branchCaptures: null,
                          alternativeCursor: undefined,
                        })
                      }
                    >
                      {m.saved.name}: {m.move.san} ({(m.loss * 100).toFixed(1)}{" "}
                      expected-point loss)
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </section>
          {/* Top critical moments list */}
          <section aria-label="Critical moments">
            <h3>Top critical moments</h3>
            <div className="moment-list">
              {moments
                .sort((a, b) => b.loss - a.loss)
                .slice(0, 10)
                .map((m, i) => (
                  <button
                    key={i}
                    onClick={() =>
                      onOpen({
                        ...m.saved.session,
                        ply: m.ply,
                        view: "review",
                        branch: null,
                        branchMove: null,
                        branchCaptures: null,
                      })
                    }
                  >
                    <span className="moment-game">{m.saved.name}</span>
                    <span className="moment-detail">
                      {m.move.san} · {m.label} · −{(m.loss * 100).toFixed(1)}{" "}
                      pts · {m.phase}
                    </span>
                  </button>
                ))}
            </div>
            {!moments.length && (
              <p>No critical moments found with current filters.</p>
            )}
          </section>

          <button onClick={exportReport}>Export weakness report (.md)</button>
        </>
      )}
    </section>
  );
}

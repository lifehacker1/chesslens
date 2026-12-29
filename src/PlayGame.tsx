import { timedAssessmentTrack } from "./conversionAssessment";
import { GameWinner } from "./GameWinner";
import { chooseOpponentMove, opponentSearchOptions } from "./playDifficulty";
import {
  Fragment,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import cpuChipUrl from "./assets/stitch/cpu-chip.svg";
import { GameIcon } from "./GameIcon";
import { BoardStep, ControlIcon } from "./ReplayNavigation";
import { useHistoryBack } from "./appHistory";
import { Chess, DEFAULT_POSITION } from "chess.js";
import {
  eloRange,
  supportsTargetElo,
  analyse,
  bundledEngines,
  readCustomEngines,
} from "./engine";
import { StudyBoard } from "./StudyBoard";
import { CapturedMaterial } from "./CapturedMaterial";
import { capturedPieces, materialCount } from "./material";
import { downloadFile, newSession } from "./archiveLibrary";
import { saveGame } from "./reviewStorage";
import {
  clockRemaining,
  elapsedPlayTime,
  formatElapsedPlayTime,
  startElapsedPlayClock,
  playTimeControls,
  formatPlayTime,
  startPlayClock,
  type ClockSide,
} from "./playClock";
import {
  advancePlay,
  checkpointPlayClocks,
  freezeSavedPlayClocks,
  pausePlayClocks,
  readSavedPlay,
  playClockRunning,
  resumePlayClocks,
  describePlaySource,
  describePlayStrength,
  drawPlay,
  gameResult,
  newPlaySession,
  playBoard,
  playElapsedClock,
  playPgn,
  playSessionBoard,
  playStrengthPresets,
  resignPlay,
  resolvePlaySessionType,
  savePlaySession,
  settlePlayTimeout,
  undoPlayTurn,
  type PlayPracticeSource,
  type PlaySession,
  type PlaySessionType,
  type PlayStrengthId,
} from "./playStorage";
import "./play.css";
import {
  ActionButton,
  ActionGroup,
  SurfacePanel,
  TabStrip,
} from "./uiPrimitives";

export type PlayHandoff = {
  fen: string;
  sessionType?: PlaySessionType;
  source?: PlaySession["source"];
  practiceSource?: PlayPracticeSource;
  returnTo?: "openings";
  preferredSide?: "w" | "b";
  priorFen?: string;
  priorMoves?: string[];
  initialTimeControl?: (typeof playTimeControls)[number]["id"];
};

export type PlayRequest =
  PlayHandoff | { session: PlaySession; automatic?: boolean };

function PlayerClock({
  session,
  side,
  turn,
}: {
  session: PlaySession;
  side: ClockSide;
  turn: ClockSide;
}) {
  const [now, setNow] = useState(Date.now);
  const running = playClockRunning(session) && side === turn;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const tick = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(tick);
  }, [session, running]);
  const time = session.clock
    ? formatPlayTime(clockRemaining(session.clock, turn, now)[side])
    : formatElapsedPlayTime(
        elapsedPlayTime(playElapsedClock(session), turn, now)[side],
      );
  return (
    <span
      className="play-clock"
      role="timer"
      aria-label={side === "w" ? "White clock" : "Black clock"}
      data-running={running || undefined}
    >
      {time}
    </span>
  );
}
export function PlayGame({
  request,
  onClose,
  onSetup,
  onReview,
  onReturnSource,
  onOpenings,
  active,
  onSafetyChange,
  onSessionChange,
}: {
  request: PlayRequest;
  active: boolean;
  onSessionChange: (session: PlaySession | null) => void;
  onSafetyChange: (locked: boolean) => void;
  onReturnSource: (source?: PlayPracticeSource) => void;
  onOpenings: () => void;
  onClose: () => void;
  onSetup: () => void;
  onReview: (
    pgn: string,
    meta?: { sessionType: PlaySessionType; practiceSourceLabel?: string },
  ) => void;
}) {
  const waitingForResume = useRef("session" in request && !!request.automatic);
  const [session, setSession] = useState<PlaySession | null>(() => {
    if (!("session" in request)) return null;
    const saved = readSavedPlay(request.session);
    return active && !document.hidden && !waitingForResume.current
      ? resumePlayClocks(saved)
      : saved;
  });
  const sessionRef = useRef(session);
  const flight = useRef<PlaySession | null>(null);
  const playing = useRef(active && !document.hidden);
  const activeRef = useRef(active);
  function replaceSession(next: PlaySession) {
    sessionRef.current = next;
    setSession(next);
  }
  useEffect(() => {
    onSessionChange(session);
    if (session?.status === "in-progress") {
      try {
        sessionStorage.setItem("chesslens-active-play", session.id);
      } catch {}
    }
  }, [session, onSessionChange]);
  const [side, setSide] = useState<"w" | "b">(
    "fen" in request
      ? (request.preferredSide ?? new Chess(request.fen).turn())
      : request.session.side,
  );
  const [timeControl, setTimeControl] = useState<string>(
    "fen" in request ? (request.initialTimeControl ?? "untimed") : "untimed",
  );
  const engines = [
    ...bundledEngines,
    ...readCustomEngines().filter(
      (e) => !bundledEngines.some((b) => b.id === e.id),
    ),
  ];
  const [engineId, setEngineId] = useState(bundledEngines[0].id);
  const engine = engines.find((e) => e.id === engineId) ?? bundledEngines[0];
  const categories: Record<string, string[]> = {
    Untimed: ["untimed"],
    Bullet: ["one", "two-one"],
    Blitz: ["three", "three-two", "five"],
    Rapid: ["ten", "fifteen-ten", "thirty"],
    Classical: ["sixty-thirty"],
    Daily: ["daily"],
  };
  const category =
    Object.keys(categories).find((k) => categories[k].includes(timeControl)) ||
    "Untimed";
  const [targetElo, setTargetElo] = useState<number>();
  const [strength, setStrength] = useState<PlayStrengthId>("master");
  const preset = playTimeControls.find(({ id }) => id === timeControl);
  const [saving, setSaving] = useState(false),
    [thinking, setThinking] = useState(false),
    [hinting, setHinting] = useState(false),
    [hintText, setHintText] = useState(""),
    [drawNotice, setDrawNotice] = useState(""),
    [error, setError] = useState("");
  const [pending, setPending] = useState<PlaySession | null>(null),
    [retry, setRetry] = useState(0);
  const controller = useRef<AbortController | null>(null),
    hintController = useRef<AbortController | null>(null),
    busy = useRef(false);
  const setupAfterSave = useRef(false);
  const [confirmation, setConfirmation] = useState<"restart" | "resign" | null>(
    null,
  );
  const [focused, setFocused] = useState(false);
  const [replayPly, setReplayPly] = useState<number | null>(null);
  const [menuPlacement, setMenuPlacement] = useState("above");
  const [menuHeight, setMenuHeight] = useState(240);
  const playMenu = useRef<HTMLDetailsElement>(null);
  const focusToggle = useRef<HTMLElement>(null);
  const restoreFocusToggle = useRef(false);
  const keepPlayingButton = useRef<HTMLButtonElement>(null);
  const live = useRef(true);
  const focusedPlay = active && focused && !!session;

  function changeClockActivity(next: boolean, render = true) {
    if (playing.current === next) return;
    playing.current = next;
    const now = Date.now();
    const transition = (s: PlaySession) =>
      next && !waitingForResume.current
        ? resumePlayClocks(s, now)
        : pausePlayClocks(s, now);
    if (flight.current) flight.current = transition(flight.current);
    if (sessionRef.current) {
      const updated = transition(sessionRef.current);
      sessionRef.current = updated;
      if (!next) checkpointPlayClocks(updated, now);
      if (render) setSession(updated);
    }
    if (!next) {
      controller.current?.abort();
      hintController.current?.abort();
      if (render) {
        setThinking(false);
        setHinting(false);
      }
    }
  }
  useLayoutEffect(() => {
    activeRef.current = active;
    changeClockActivity(active && !document.hidden);
  }, [active]);
  useLayoutEffect(() => {
    const visibility = () =>
      changeClockActivity(activeRef.current && !document.hidden);
    const hide = () => changeClockActivity(false);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    const checkpoint = window.setInterval(() => {
      if (
        playing.current &&
        !waitingForResume.current &&
        sessionRef.current &&
        !busy.current
      )
        checkpointPlayClocks(sessionRef.current);
    }, 1000);
    return () => {
      changeClockActivity(false, false);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
      window.clearInterval(checkpoint);
    };
  }, []);
  useEffect(() => {
    if (
      !active ||
      !session?.clock ||
      session.status !== "in-progress" ||
      saving ||
      pending
    )
      return;
    const turn = playBoard(session).turn();
    // Page hide can checkpoint zero just before the timeout callback runs.
    if (session.clock.startedAt === null) {
      const expired = settlePlayTimeout(session);
      if (expired !== session) change(expired);
      return;
    }
    const deadline = session.clock.startedAt + session.clock.remaining[turn];
    function checkTimeout() {
      if (
        !session ||
        busy.current ||
        !playing.current ||
        sessionRef.current !== session
      )
        return;
      const expired = settlePlayTimeout(session);
      if (expired !== session) change(expired);
    }
    const timer = window.setTimeout(
      checkTimeout,
      Math.max(0, deadline - Date.now()),
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [active, session, saving, pending]);
  useEffect(() => {
    if (!active) {
      setFocused(false);
      setConfirmation(null);
    }
  }, [active]);
  useEffect(() => {
    if (active && confirmation) {
      keepPlayingButton.current?.scrollIntoView({
        block: "center",
        inline: "nearest",
      });
      keepPlayingButton.current?.focus({ preventScroll: true });
    }
  }, [active, confirmation]);
  useEffect(() => {
    if (!active || (!focusedPlay && !confirmation)) return;
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (confirmation) {
        setConfirmation(null);
        focusToggle.current?.focus();
      } else {
        exitFocusedPlay();
      }
    }
    window.addEventListener("keydown", exitOnEscape);
    return () => window.removeEventListener("keydown", exitOnEscape);
  }, [active, focusedPlay, confirmation]);
  useLayoutEffect(() => {
    if (focusedPlay || !restoreFocusToggle.current) return;
    restoreFocusToggle.current = false;
    focusToggle.current?.focus({ preventScroll: true });
  }, [focusedPlay]);
  function exitFocusedPlay() {
    restoreFocusToggle.current = true;
    setFocused(false);
  }
  useLayoutEffect(() => {
    onSafetyChange(saving || !!pending);
    return () => onSafetyChange(false);
  }, [saving, pending, onSafetyChange]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    live.current = true;

    return () => {
      live.current = false;
      controller.current?.abort();
      hintController.current?.abort();
      previous?.focus();
    };
  }, []);
  async function archive(s: PlaySession) {
    const sessionType = resolvePlaySessionType(s);
    const label = describePlaySource(s);
    await saveGame(
      {
        ...newSession(playPgn(s), s.options),
        source: "pgn",
        sessionType,
        ...(label ? { practiceSourceLabel: label } : {}),
      },
      sessionType === "position-practice"
        ? label && label !== "Custom position"
          ? `Position practice · ${label}`
          : "Played from position"
        : "Played against engine",
    );
  }
  async function commit(next: PlaySession) {
    if (busy.current) return;
    waitingForResume.current = false;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      flight.current = playing.current
        ? resumePlayClocks(next)
        : pausePlayClocks(next);
      // Persist a stopped snapshot at every committed move. Active elapsed time
      // is tracked in memory and checkpointed separately for this revision.
      const saved = await savePlaySession(
        freezeSavedPlayClocks(flight.current),
      );
      const latest = flight.current!;
      const current = {
        ...saved,
        clock: latest.clock,
        elapsedClock: latest.elapsedClock,
      };
      checkpointPlayClocks(current);
      if (!live.current) return;
      replaceSession(current);
      setPending(null);
      if (saved.status !== "in-progress") {
        try {
          await archive(saved);
          if (live.current && setupAfterSave.current) onSetup();
        } catch {
          setError("Your game is saved. Its review copy could not be saved.");
        }
      }
    } catch (e) {
      if (live.current) {
        setPending(pausePlayClocks(flight.current ?? next));
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    } finally {
      flight.current = null;
      busy.current = false;
      if (live.current) setSaving(false);
    }
  }
  useEffect(() => {
    if (
      !active ||
      !session ||
      !playClockRunning(session) ||
      session.status !== "in-progress" ||
      saving ||
      pending ||
      error ||
      playBoard(session).turn() === session.side ||
      settlePlayTimeout(session) !== session
    )
      return;
    const abort = new AbortController();
    controller.current = abort;
    setThinking(true);
    const position = playBoard(session);
    const legal = new Set(
      position.moves({ verbose: true }).map((move) => move.lan),
    );
    let best = "";
    void analyse(
      [position.fen()],
      (_, evaluation) => {
        best = chooseOpponentMove(
          session,
          position.turn(),
          evaluation,
          (move) => legal.has(move),
        );
      },
      abort.signal,
      opponentSearchOptions(session),
      {},
      undefined,
      session.targetElo,
    )
      .then(async () => {
        if (
          abort.signal.aborted ||
          !playing.current ||
          sessionRef.current !== session
        )
          return;
        if (!best) throw Error("The engine returned no move. Retry its turn.");
        await commit(advancePlay(session, best));
      })
      .catch((e) => {
        if (!abort.signal.aborted)
          setError(e instanceof Error ? e.message : "Engine unavailable.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setThinking(false);
      });
    return () => {
      abort.abort();
      setThinking(false);
    };
  }, [session, saving, pending, retry, active]);
  const shown = pending || session,
    board = shown
      ? playBoard(shown)
      : new Chess("fen" in request ? request.fen : DEFAULT_POSITION);
  const activePracticeSource: PlayPracticeSource | undefined = shown
    ? shown.practiceSource
    : "practiceSource" in request
      ? request.practiceSource
      : undefined;
  const assessmentTrack = timedAssessmentTrack(activePracticeSource);
  const conversion = !!assessmentTrack;
  const activeLegacySource = shown
    ? shown.source
    : "source" in request
      ? request.source
      : undefined;
  const isPractice = shown
    ? resolvePlaySessionType(shown) === "position-practice"
    : ("sessionType" in request &&
        request.sessionType === "position-practice") ||
      !!activePracticeSource ||
      !!activeLegacySource ||
      ("returnTo" in request && request.returnTo === "openings") ||
      board.fen() !== DEFAULT_POSITION;
  const sourceLabel = shown
    ? describePlaySource(shown)
    : (activePracticeSource?.label ??
      (activeLegacySource
        ? activeLegacySource.ply > 0
          ? `Review · ply ${activeLegacySource.ply}`
          : "Review · Starting position"
        : isPractice
          ? "Custom position"
          : undefined));
  const isOpeningSource =
    activePracticeSource?.kind === "opening" ||
    ("returnTo" in request && request.returnTo === "openings");
  const isReviewSource =
    activePracticeSource?.kind === "review" ||
    (!activePracticeSource && !!activeLegacySource);
  const isLearnSource =
    isOpeningSource ||
    (!!activePracticeSource && activePracticeSource.kind !== "review");
  useHistoryBack(active, () => {
    if (saving || pending) {
      return false;
    }
    if (confirmation) {
      setConfirmation(null);
      focusToggle.current?.focus();
      return;
    }
    if (focused) {
      exitFocusedPlay();
      return;
    }
    if (isReviewSource) {
      onReturnSource(
        activePracticeSource ??
          (activeLegacySource
            ? {
                kind: "review",
                label: sourceLabel || "Review position",
                pgn: activeLegacySource.pgn,
                ply: activeLegacySource.ply,
              }
            : undefined),
      );
      return;
    }
    if (isLearnSource) {
      onReturnSource(activePracticeSource);
      return;
    }
    close();
  });
  const playerSide = shown?.side || side;
  const playedMoves = shown
    ? playSessionBoard(shown).history({ verbose: true })
    : [];
  const currentPly = Math.min(
    replayPly ?? playedMoves.length,
    playedMoves.length,
  );
  const previewing = currentPly < playedMoves.length;
  const displayedMove = playedMoves[currentPly - 1];
  const displayedFen = previewing
    ? (displayedMove?.after ?? playedMoves[0].before)
    : board.fen();
  const opponentSide = playerSide === "w" ? "b" : "w";
  const captures = capturedPieces(playedMoves.slice(0, currentPly));
  const { advantage } = materialCount(
    previewing ? new Chess(displayedFen) : board,
  );
  const partialCaptures = !!shown && shown.startingFen !== DEFAULT_POSITION;
  function seekPlayedMove(ply: number) {
    const target = Math.max(0, Math.min(ply, playedMoves.length));
    setReplayPly(target === playedMoves.length ? null : target);
  }
  const movePairs: { label: string; moves: { san: string; ply: number }[] }[] =
    [];
  for (const [index, move] of playedMoves.entries()) {
    if (move.color === "w" || !movePairs.length) {
      const number = move.before.split(" ")[5];
      movePairs.push({
        label: move.color === "w" ? number + "." : number + "…",
        moves: [],
      });
    }
    movePairs.at(-1)?.moves.push({ san: move.san, ply: index + 1 });
  }
  const liveTurn =
    shown?.status === "in-progress" &&
    playClockRunning(shown) &&
    !pending &&
    !error
      ? board.turn()
      : undefined;
  function change(next: PlaySession) {
    setReplayPly(null);
    controller.current?.abort();
    hintController.current?.abort();
    setThinking(false);
    setHinting(false);
    setHintText("");
    setDrawNotice("");
    void commit(next);
  }
  function requestHint(currentSession: PlaySession) {
    if (
      !playing.current ||
      hinting ||
      thinking ||
      saving ||
      pending ||
      currentSession.clock
    )
      return;
    const currentBoard = playBoard(currentSession);
    if (
      currentBoard.turn() !== currentSession.side ||
      currentBoard.isGameOver()
    )
      return;
    hintController.current?.abort();
    const abort = new AbortController();
    hintController.current = abort;
    setHinting(true);
    setHintText("");
    let best = "";
    void analyse(
      [currentBoard.fen()],
      (_, evaluation) => {
        best = evaluation.best;
      },
      abort.signal,
      {
        ...currentSession.options,
        depth: Math.max(10, currentSession.options.depth),
      },
    )
      .then(() => {
        if (abort.signal.aborted || !live.current) return;
        if (!best || best === "(none)") {
          setHintText("No hint available in this position.");
          return;
        }
        const probe = new Chess(currentBoard.fen());
        const move = probe.move({
          from: best.slice(0, 2),
          to: best.slice(2, 4),
          promotion: best[4],
        });
        setHintText(`Hint: try ${move?.san || best}`);
      })
      .catch(() => {
        if (!abort.signal.aborted && live.current)
          setHintText("Hint unavailable right now.");
      })
      .finally(() => {
        if (!abort.signal.aborted && live.current) setHinting(false);
      });
  }
  function offerDraw(currentSession: PlaySession) {
    if (!playing.current || hinting || thinking || saving || pending) return;
    const currentBoard = playBoard(currentSession);
    if (currentBoard.isGameOver()) return;
    if (currentSession.moves.length < 4) {
      setDrawNotice("Play at least two full moves before offering a draw.");
      return;
    }
    hintController.current?.abort();
    const abort = new AbortController();
    hintController.current = abort;
    setHinting(true);
    setDrawNotice("Evaluating draw offer…");
    let cp = 0;
    let mate: number | undefined;
    void analyse(
      [currentBoard.fen()],
      (_, evaluation) => {
        cp = evaluation.cp;
        mate = evaluation.mate;
      },
      abort.signal,
      currentSession.options,
    )
      .then(() => {
        if (abort.signal.aborted || !live.current) return;
        const engineIsWhite = currentSession.side === "b";
        const engineLead =
          mate !== undefined
            ? (engineIsWhite ? mate > 0 : mate < 0)
              ? 9999
              : -9999
            : engineIsWhite
              ? cp
              : -cp;
        if (engineLead <= 45) {
          setDrawNotice("");
          change(drawPlay(currentSession));
        } else {
          setDrawNotice("The engine declines the draw and plays on.");
        }
      })
      .catch(() => {
        if (!abort.signal.aborted && live.current)
          setDrawNotice("Could not evaluate draw offer.");
      })
      .finally(() => {
        if (!abort.signal.aborted && live.current) setHinting(false);
      });
  }
  function close() {
    if (saving || pending) return;
    controller.current?.abort();
    onClose();
  }
  return (
    <SurfacePanel
      className="play-workspace"
      aria-label="Play chess"
      data-play-focus={focusedPlay || undefined}
    >
      <div className="games-heading">
        <h2>
          {focusedPlay
            ? "Focused play"
            : isPractice
              ? "Position practice"
              : shown
                ? shown.status === "in-progress"
                  ? "In play"
                  : "Game finished"
                : "Game setup"}
        </h2>
        {focusedPlay && (
          <button
            type="button"
            aria-keyshortcuts="Escape"
            onClick={exitFocusedPlay}
          >
            <GameIcon name="undo" /> Exit focused play
          </button>
        )}
      </div>
      <div className="play-context">
        {isReviewSource && (
          <button
            className="back-to-review"
            disabled={saving || !!pending}
            onClick={() =>
              onReturnSource(
                activePracticeSource ??
                  (activeLegacySource
                    ? {
                        kind: "review",
                        label: sourceLabel || "Review position",
                        pgn: activeLegacySource.pgn,
                        ply: activeLegacySource.ply,
                      }
                    : undefined),
              )
            }
          >
            Back to review
          </button>
        )}
        {isLearnSource && (
          <button
            className="back-to-review"
            disabled={saving || !!pending}
            onClick={() => onReturnSource(activePracticeSource)}
          >
            {conversion
              ? "Back to training scorecard"
              : activePracticeSource?.kind === "coach"
                ? "Back to Explain move"
                : "Back to lesson"}
          </button>
        )}
        {isPractice && sourceLabel && (
          <span className="play-source-pill">{sourceLabel}</span>
        )}
      </div>
      {!session && !pending && (
        <div className="play-setup">
          <div>
            <span>Play as</span>
            <TabStrip
              label="Play as"
              active={side}
              items={[
                { id: "w", label: "White" },
                { id: "b", label: "Black" },
              ]}
              onSelect={setSide}
            />
          </div>
          <label>
            Opponent engine
            <select
              aria-label="Opponent engine"
              value={engine.id}
              onChange={(e) => {
                setEngineId(e.target.value);
                setTargetElo(undefined);
              }}
            >
              {engines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <div className="play-clock-category">
            <span>Time control</span>
            <TabStrip
              label="Clock category"
              active={category}
              items={Object.keys(categories).map((id) => ({ id, label: id }))}
              onSelect={(id) => setTimeControl(categories[id][0])}
            />
          </div>
          {category !== "Untimed" && (
            <div className="play-time-control">
              <TabStrip
                label="Time preset"
                active={timeControl}
                items={playTimeControls
                  .filter((p) => categories[category].includes(p.id))
                  .map(({ id, label }) => ({ id, label }))}
                onSelect={setTimeControl}
              />
            </div>
          )}
          <div className="play-strength-control">
            <div className="strength-mode">
              <span>
                {targetElo !== undefined
                  ? `Target ${targetElo} Elo`
                  : "Opponent strength"}
              </span>
              {supportsTargetElo(engine) && (
                <button
                  type="button"
                  onClick={() =>
                    setTargetElo(targetElo === undefined ? 1600 : undefined)
                  }
                >
                  {targetElo === undefined ? "Target Elo" : "Use presets"}
                </button>
              )}
            </div>
            {targetElo !== undefined ? (
              <label className="elo-range">
                <input
                  type="range"
                  aria-label="Opponent Elo"
                  {...eloRange}
                  step={10}
                  value={targetElo}
                  onChange={(e) => setTargetElo(e.target.valueAsNumber)}
                />
              </label>
            ) : (
              <TabStrip
                label="Opponent strength"
                active={strength}
                items={playStrengthPresets.map((p) => ({
                  id: p.id,
                  label: p.label.split(" · ")[0],
                }))}
                onSelect={setStrength}
              />
            )}
            <small className="play-setup-note">
              {targetElo !== undefined
                ? "Approximate strength at this search time."
                : strength === "casual"
                  ? "More forgiving: the opponent can miss stronger moves."
                  : strength === "club"
                    ? "Closer to the best move, with room for small mistakes."
                    : "Plays the best move the engine finds."}
            </small>
          </div>
          {board.isGameOver() && (
            <p role="alert">
              This position has already ended. Choose another position to play.
            </p>
          )}
          <small className="play-setup-note">
            Clocks pause when you leave the game.
          </small>
          <ActionButton
            variant="primary"
            disabled={saving || board.isGameOver()}
            onClick={() => {
              window.scrollTo?.({ top: 0, behavior: "instant" });
              void commit(
                newPlaySession(
                  "fen" in request ? request.fen : DEFAULT_POSITION,
                  side,
                  "source" in request ? request.source : undefined,
                  preset?.initialMs,
                  preset?.incrementMs,
                  strength,
                  "fen" in request
                    ? {
                        engine,
                        targetElo,
                        sessionType: isPractice
                          ? "position-practice"
                          : "new-game",
                        practiceSource: request.practiceSource,
                        priorFen: request.priorFen,
                        priorMoves: request.priorMoves,
                      }
                    : { engine },
                ),
              );
            }}
          >
            Start game
          </ActionButton>
          {!isPractice && (
            <button
              type="button"
              className="play-opening-shortcut"
              onClick={onOpenings}
            >
              Practice an opening
            </button>
          )}
        </div>
      )}
      {shown && (
        <p className="play-status" role="status">
          {saving ? (
            "Saving game…"
          ) : pending ? (
            "Not saved — retry before leaving"
          ) : waitingForResume.current && shown.status === "in-progress" ? (
            <>
              {board.turn() === shown.side ? "Your turn" : "Engine turn"} ·
              Paused{" "}
              <button
                className="resume-clock"
                onClick={() => {
                  waitingForResume.current = false;
                  replaceSession(resumePlayClocks(shown));
                }}
              >
                Resume play
              </button>
            </>
          ) : thinking ? (
            "Engine thinking…"
          ) : shown.status === "completed" ? (
            `Game over · ${shown.endedBy === "timeout" ? "Time expired" : shown.endedBy === "resign" ? "Resigned" : shown.endedBy === "draw" ? "Draw agreed" : board.isCheckmate() ? "Checkmate" : "Draw"} · ${shown.result}`
          ) : shown.status === "abandoned" ? (
            "Game ended"
          ) : (
            `${board.turn() === shown.side ? "Your turn" : "Engine turn"}${board.isCheck() ? " · Check" : ""} · Saved on this device`
          )}
        </p>
      )}
      <div
        className="play-board-panel"
        data-live={shown?.status === "in-progress" || undefined}
      >
        <div
          className="play-player"
          data-turn={(!!liveTurn && liveTurn !== playerSide) || undefined}
        >
          <span
            className="play-player-avatar is-engine"
            style={
              { "--cpu-icon-url": `url("${cpuChipUrl}")` } as CSSProperties
            }
            aria-hidden="true"
          />
          <div className="play-player-info">
            <strong>
              {shown?.options.engine.name ?? engine.name}
              <GameWinner
                result={
                  shown?.status === "completed" ? shown.result : undefined
                }
                side={opponentSide}
              />
            </strong>
            <span>
              {shown
                ? describePlayStrength(shown.options, shown.targetElo)
                : targetElo !== undefined
                  ? `Target ${targetElo} Elo`
                  : (playStrengthPresets.find((p) => p.id === strength)
                      ?.label ?? "Local opponent")}
            </span>
            {shown && (
              <CapturedMaterial
                color={opponentSide}
                captures={captures[opponentSide]}
                advantage={advantage[opponentSide]}
                partial={partialCaptures}
              />
            )}
          </div>
          {shown && (
            <PlayerClock
              session={shown}
              side={playerSide === "w" ? "b" : "w"}
              turn={board.turn()}
            />
          )}
        </div>
        <StudyBoard
          play
          fen={displayedFen}
          label="Play board"
          flipped={(shown?.side || side) === "b"}
          last={displayedMove}
          onMove={
            session &&
            !previewing &&
            (playClockRunning(session) || waitingForResume.current) &&
            session.status === "in-progress" &&
            board.turn() === session.side &&
            !saving &&
            !pending &&
            !thinking &&
            !error &&
            !confirmation
              ? (move) => change(advancePlay(session, move))
              : undefined
          }
        />
        <div
          className="play-player"
          data-turn={liveTurn === playerSide || undefined}
        >
          <span className="play-player-avatar is-human" aria-hidden="true">
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="10" cy="6.5" r="3.2" />
              <path d="M4.2 16.8c1-2.8 3.2-4.3 5.8-4.3s4.8 1.5 5.8 4.3" />
            </svg>
          </span>
          <div className="play-player-info">
            <strong>
              You
              <GameWinner
                result={
                  shown?.status === "completed" ? shown.result : undefined
                }
                side={playerSide}
              />
            </strong>
            <span>{(shown?.side || side) === "w" ? "White" : "Black"}</span>
            {shown && (
              <CapturedMaterial
                color={playerSide}
                captures={captures[playerSide]}
                advantage={advantage[playerSide]}
                partial={partialCaptures}
              />
            )}
          </div>
          {shown && (
            <PlayerClock
              session={shown}
              side={playerSide}
              turn={board.turn()}
            />
          )}
        </div>
      </div>
      <div className="play-details">
        <ActionGroup
          className="play-actions play-control-panel board-controls"
          aria-label="Play controls"
        >
          {playedMoves.length > 0 && (
            <>
              {previewing && (
                <ActionButton
                  aria-label="First"
                  title="First position"
                  disabled={currentPly === 0}
                  onClick={() => seekPlayedMove(0)}
                >
                  <GameIcon name="first" />
                </ActionButton>
              )}
              <BoardStep
                direction="previous"
                disabled={currentPly === 0}
                onStep={() => seekPlayedMove(currentPly - 1)}
              />
              <BoardStep
                direction="next"
                disabled={!previewing}
                onStep={() => seekPlayedMove(currentPly + 1)}
              />
              {previewing && (
                <ActionButton
                  aria-label={
                    shown?.status === "in-progress"
                      ? "Back to live"
                      : "Final position"
                  }
                  title={
                    shown?.status === "in-progress"
                      ? "Back to live"
                      : "Final position"
                  }
                  onClick={() => seekPlayedMove(playedMoves.length)}
                >
                  <GameIcon name="last" />
                </ActionButton>
              )}
            </>
          )}
          {shown && !previewing && (
            <button
              type="button"
              className="play-icon-action"
              aria-label="Undo turn"
              disabled={
                saving || !!pending || !shown.moves.length || !!shown.clock
              }
              title={
                shown.clock ? "Undo is available in untimed games" : "Undo turn"
              }
              onClick={() => change(undoPlayTurn(shown))}
            >
              <GameIcon name="undo" />
            </button>
          )}
          {shown &&
            !previewing &&
            !shown.clock &&
            shown.status === "in-progress" && (
              <button
                type="button"
                className="primary play-hint-action"
                aria-label="Hint"
                title={hinting ? "Finding a hint…" : "Hint"}
                aria-busy={hinting}
                disabled={
                  saving ||
                  !!pending ||
                  thinking ||
                  hinting ||
                  board.turn() !== shown.side
                }
                onClick={() => requestHint(shown)}
              >
                <GameIcon name="practice" />
              </button>
            )}
          <details
            className={`replay-menu play-game-menu ${menuPlacement}`}
            onToggle={(event) => {
              if (!event.currentTarget.open) return;
              const bounds = event.currentTarget.getBoundingClientRect();
              const above = bounds.top - 16;
              const below = window.innerHeight - bounds.bottom - 88;
              setMenuPlacement(above >= below ? "above" : "below");
              setMenuHeight(
                Math.max(48, Math.min(320, Math.max(above, below) - 10)),
              );
            }}
            ref={playMenu}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !event.currentTarget.open) return;
              event.stopPropagation();
              event.currentTarget.open = false;
              focusToggle.current?.focus();
            }}
          >
            <summary
              ref={focusToggle}
              aria-label="Game actions"
              title="Game actions"
            >
              <ControlIcon kind="more" />
            </summary>
            <div
              className="replay-menu-content"
              style={{ maxHeight: menuHeight }}
            >
              <button
                type="button"
                className="play-library-link"
                disabled={saving || !!pending}
                onClick={close}
              >
                <GameIcon name="openings" /> Saved games
              </button>
              {session && !focusedPlay && (
                <button
                  type="button"
                  onClick={() => {
                    if (playMenu.current) playMenu.current.open = false;
                    setFocused(true);
                  }}
                >
                  <GameIcon name="endgames" /> Focused play
                </button>
              )}
              {shown && (
                <>
                  {!conversion && (
                    <button
                      className="play-icon-action"
                      aria-label="Restart from starting position"
                      title="Restart from starting position"
                      disabled={saving || !!pending}
                      onClick={() => {
                        if (playMenu.current) playMenu.current.open = false;
                        setConfirmation("restart");
                      }}
                    >
                      <GameIcon name="refresh" /> Restart
                    </button>
                  )}
                  {shown.status === "in-progress" && (
                    <>
                      <button
                        type="button"
                        disabled={saving || !!pending}
                        onClick={() => {
                          if (busy.current) return;
                          controller.current?.abort();
                          hintController.current?.abort();
                          onSetup();
                        }}
                      >
                        <ControlIcon kind="pause" /> Play later
                      </button>
                      <button
                        type="button"
                        className="play-secondary"
                        disabled={saving || !!pending}
                        onClick={() => {
                          if (playMenu.current) playMenu.current.open = false;
                          setConfirmation("resign");
                        }}
                      >
                        <GameIcon name="end" /> Resign
                      </button>
                      {assessmentTrack !== "defence" && (
                        <button
                          type="button"
                          className="play-secondary"
                          disabled={saving || !!pending || thinking || hinting}
                          onClick={() => offerDraw(shown)}
                        >
                          Offer draw
                        </button>
                      )}
                    </>
                  )}
                  {(!conversion || shown.status !== "in-progress") && (
                    <>
                      <button
                        className="play-secondary"
                        onClick={() => {
                          downloadFile("chesslens-play.pgn", playPgn(shown));
                          if (playMenu.current) playMenu.current.open = false;
                          focusToggle.current?.focus();
                        }}
                      >
                        <GameIcon name="export" /> Export PGN
                      </button>
                      <button
                        className="play-secondary"
                        disabled={saving || !!pending || !shown.moves.length}
                        onClick={() => {
                          controller.current?.abort();
                          onReview(playPgn(shown), {
                            sessionType: resolvePlaySessionType(shown),
                            practiceSourceLabel: describePlaySource(shown),
                          });
                        }}
                      >
                        <GameIcon name="analyse" /> Review this game
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </details>
        </ActionGroup>
        {playedMoves.length > 0 && (
          <div className="play-replay-position" aria-live="polite">
            {previewing ? "Replay" : "Move"} {currentPly}/{playedMoves.length}
            {previewing && shown?.status === "in-progress" && shown.clock
              ? " · Clock running"
              : ""}
          </div>
        )}
        {shown && (
          <p className="play-moves" aria-label="Played moves">
            {movePairs.length
              ? movePairs.map(({ label, moves }, index) => (
                  <Fragment key={label}>
                    <span className="play-move-pair">
                      <span
                        className="play-move-number"
                        aria-hidden="true"
                        data-number={label}
                      />
                      {moves.map(({ san, ply }, moveIndex) => (
                        <Fragment key={ply}>
                          {moveIndex > 0 && " "}
                          <button
                            type="button"
                            className="play-history-move"
                            aria-current={
                              currentPly === ply ? "step" : undefined
                            }
                            onClick={() => seekPlayedMove(ply)}
                          >
                            {san}
                          </button>
                        </Fragment>
                      ))}
                    </span>
                    {index < movePairs.length - 1 ? " " : ""}
                  </Fragment>
                ))
              : "No moves played"}
          </p>
        )}
        {(hintText || drawNotice) && (
          <p className="play-hint-banner">{hintText || drawNotice}</p>
        )}
      </div>
      {(confirmation || error || pending) && (
        <div className="play-feedback">
          {confirmation && shown && (
            <ActionGroup
              className="play-confirmation"
              aria-label="Confirm game action"
            >
              <p>
                {confirmation === "restart"
                  ? "Restart this game? The current moves will be cleared."
                  : "Resign this game? Your opponent will be awarded the win."}
              </p>
              <button
                disabled={saving || !!pending}
                onClick={() => {
                  setConfirmation(null);
                  if (confirmation === "restart") {
                    const restarted: PlaySession = {
                      ...shown,
                      moves: [],
                      endedBy: undefined,
                    };
                    const restartBoard = playBoard(restarted);
                    const now = Date.now();
                    change({
                      ...restarted,
                      status: restartBoard.isGameOver()
                        ? "completed"
                        : "in-progress",
                      result: gameResult(restartBoard),
                      clock:
                        shown.clock &&
                        startPlayClock(
                          shown.clock.initialMs,
                          now,
                          shown.clock.incrementMs,
                        ),
                      elapsedClock: shown.clock
                        ? undefined
                        : startElapsedPlayClock(
                            restartBoard.isGameOver() ? null : now,
                          ),
                      updatedAt: now,
                    });
                  } else {
                    setupAfterSave.current = !conversion;
                    change(resignPlay(shown));
                  }
                }}
              >
                Confirm {confirmation}
              </button>
              <button
                ref={keepPlayingButton}
                onClick={() => {
                  setConfirmation(null);
                  focusToggle.current?.focus();
                }}
              >
                Keep playing
              </button>
            </ActionGroup>
          )}
          {error && <p role="alert">{error}</p>}
          {pending && (
            <>
              <button
                onClick={() =>
                  downloadFile("chesslens-unsaved-play.pgn", playPgn(pending))
                }
              >
                Export unsaved PGN
              </button>
              <button disabled={saving} onClick={() => void commit(pending)}>
                Retry save
              </button>
              <button
                disabled={saving}
                onClick={() => {
                  controller.current?.abort();
                  onClose();
                }}
              >
                Leave without unsaved changes
              </button>
            </>
          )}
          {error && !pending && session?.status !== "in-progress" && (
            <button
              onClick={() =>
                void archive(session!)
                  .then(() => {
                    if (setupAfterSave.current) onSetup();
                    else setError("");
                  })
                  .catch(() =>
                    setError("Could not save the review copy. Try again."),
                  )
              }
            >
              Retry review save
            </button>
          )}
          {error && !pending && session?.status === "in-progress" && (
            <button
              onClick={() => {
                setError("");
                setRetry((n) => n + 1);
              }}
            >
              Retry engine turn
            </button>
          )}
        </div>
      )}
    </SurfacePanel>
  );
}

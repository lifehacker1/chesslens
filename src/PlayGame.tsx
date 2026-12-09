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
import { useHistoryBack } from "./appHistory";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { analyse } from "./engine";
import { StudyBoard } from "./StudyBoard";
import { downloadFile, newSession } from "./archiveLibrary";
import { saveGame } from "./reviewStorage";
import {
  clockRemaining,
  playTimeControls,
  formatPlayTime,
  startPlayClock,
  updatePlayClock,
  type ClockSide,
  type PlayClock,
} from "./playClock";
import {
  advancePlay,
  deletePlaySession,
  describePlaySource,
  describePlayStrength,
  drawPlay,
  gameResult,
  listPlaySessions,
  newPlaySession,
  playBoard,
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
};

export type PlayRequest = PlayHandoff | { session: PlaySession };

function PlayerClock({
  clock,
  side,
  turn,
}: {
  clock: PlayClock;
  side: ClockSide;
  turn: ClockSide;
}) {
  const [now, setNow] = useState(Date.now);
  const running = clock.startedAt !== null && side === turn;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const tick = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(tick);
  }, [clock, running]);
  const remaining = clockRemaining(clock, turn, now)[side];
  return (
    <span
      className="play-clock"
      role="timer"
      aria-label={side === "w" ? "White clock" : "Black clock"}
      data-running={running || undefined}
    >
      {formatPlayTime(remaining)}
    </span>
  );
}
export function PlayLibrary({
  onOpen,
  onOpenings,
}: {
  onOpen: (request: PlayRequest) => void;
  onOpenings: () => void;
}) {
  const [sessions, setSessions] = useState<PlaySession[]>([]),
    [filter, setFilter] = useState<"all" | "in-progress" | "finished">("all"),
    [typeFilter, setTypeFilter] = useState<"all" | PlaySessionType>("all"),
    [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    const refresh = () =>
      void listPlaySessions()
        .then((s) => {
          if (live) {
            setSessions(s);
            setError("");
          }
        })
        .catch((e) => {
          if (live) setError(String(e));
        });
    refresh();
    window.addEventListener("chesslens-play-updated", refresh);
    return () => {
      live = false;
      window.removeEventListener("chesslens-play-updated", refresh);
    };
  }, []);
  async function resume(id: string) {
    try {
      const latest = await listPlaySessions();
      setSessions(latest);
      const session = latest.find((s) => s.id === id);
      if (!session) throw Error("This game is no longer on this device.");
      onOpen({ session });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this game.");
    }
  }
  return (
    <section className="panel play-library" aria-label="Play games">
      <h1>Play Library</h1>
      <ActionGroup aria-label="Start playing">
        <ActionButton
          variant="primary"
          onClick={() => onOpen({ fen: DEFAULT_POSITION })}
        >
          Play against Stockfish
        </ActionButton>
        <ActionButton onClick={onOpenings}>Practice an opening</ActionButton>
      </ActionGroup>
      {error && <p role="alert">{error}</p>}
      {sessions.length > 0 && (
        <div className="play-library-filter-bar">
          <div
            className="play-library-filters"
            role="group"
            aria-label="Filter played games"
          >
            {(
              [
                ["all", "All"],
                ["in-progress", "In progress"],
                ["finished", "Finished"],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="play-library-filters"
            role="group"
            aria-label="Filter game types"
          >
            {(
              [
                ["all", "All"],
                ["new-game", "New games"],
                ["position-practice", "Position practice"],
              ] as const
            ).map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={typeFilter === id}
                onClick={() => setTypeFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {(["in-progress", "finished"] as const)
        .filter((group) => filter === "all" || filter === group)
        .map((group) => {
          const groupSessions = sessions.filter(
            (s) =>
              (s.status === "in-progress") === (group === "in-progress") &&
              (typeFilter === "all" ||
                resolvePlaySessionType(s) === typeFilter),
          );
          return (
            <div key={group}>
              <h3>
                {group === "in-progress" ? "In progress" : "Finished games"}
              </h3>
              {!groupSessions.length && <p>No games yet.</p>}
              {groupSessions.map((s) => {
                const isPractice =
                  resolvePlaySessionType(s) === "position-practice";
                const sourceLabel = describePlaySource(s);
                const heading = isPractice
                  ? sourceLabel && sourceLabel !== "Custom position"
                    ? `Position practice · ${sourceLabel}`
                    : "Position practice"
                  : "New game";
                return (
                  <div className="play-library-row" key={s.id}>
                    <span>
                      {heading} · {describePlayStrength(s.options)} ·{" "}
                      {s.moves.length} moves played · {s.status} ·{" "}
                      {new Date(s.updatedAt).toLocaleString()}
                    </span>
                    <div className="play-library-row-actions">
                      <button onClick={() => void resume(s.id)}>
                        {s.status === "in-progress"
                          ? "Resume game"
                          : "Open played game"}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${heading}`}
                        onClick={() =>
                          void deletePlaySession(s.id).catch((e) =>
                            setError(
                              e instanceof Error
                                ? e.message
                                : "Could not delete game.",
                            ),
                          )
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
    </section>
  );
}
export function PlayGame({
  request,
  onClose,
  onReview,
  onReturnSource,
  onOpenings,
  active,
  onSafetyChange,
  appearance,
}: {
  request: PlayRequest;
  active: boolean;
  appearance: React.ReactNode;
  onSafetyChange: (locked: boolean) => void;
  onReturnSource: (source?: PlayPracticeSource) => void;
  onOpenings: () => void;
  onClose: () => void;
  onReview: (
    pgn: string,
    meta?: { sessionType: PlaySessionType; practiceSourceLabel?: string },
  ) => void;
}) {
  const [session, setSession] = useState<PlaySession | null>(
    "session" in request ? request.session : null,
  );
  const [side, setSide] = useState<"w" | "b">(
    "fen" in request
      ? (request.preferredSide ?? new Chess(request.fen).turn())
      : request.session.side,
  );
  const [timeControl, setTimeControl] = useState("untimed");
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
  const [confirmation, setConfirmation] = useState<
    "restart" | "end" | "resign" | null
  >(null);
  const [focused, setFocused] = useState(false);
  const focusToggle = useRef<HTMLButtonElement>(null);
  const confirmationTrigger = useRef<HTMLButtonElement>(null);
  const keepPlayingButton = useRef<HTMLButtonElement>(null);
  const live = useRef(true);
  const focusedPlay = active && focused && !!session;
  useEffect(() => {
    if (
      !active ||
      !session?.clock ||
      session.clock.startedAt === null ||
      session.status !== "in-progress" ||
      saving ||
      pending
    )
      return;
    const turn = playBoard(session).turn();
    const deadline = session.clock.startedAt + session.clock.remaining[turn];
    function checkTimeout() {
      if (!session || busy.current) return;
      const expired = settlePlayTimeout(session);
      if (expired !== session) change(expired);
    }
    const timer = window.setTimeout(
      checkTimeout,
      Math.max(0, deadline - Date.now()),
    );
    document.addEventListener("visibilitychange", checkTimeout);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkTimeout);
    };
  }, [active, session, saving, pending]);
  useEffect(() => {
    if (!active) {
      setFocused(false);
      setConfirmation(null);
      confirmationTrigger.current = null;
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
        confirmationTrigger.current?.focus();
      } else {
        setFocused(false);
        focusToggle.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", exitOnEscape);
    return () => window.removeEventListener("keydown", exitOnEscape);
  }, [active, focusedPlay, confirmation]);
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
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const saved = await savePlaySession(next);
      if (!live.current) return;
      setSession(saved);
      setPending(null);
      if (saved.status !== "in-progress" && saved.moves.length) {
        try {
          await archive(saved);
        } catch {
          setError(
            "Game saved, but the review library copy failed. Retry adding it to the library.",
          );
        }
      }
    } catch (e) {
      if (live.current) {
        setPending(next);
        setError(e instanceof Error ? e.message : "Save failed.");
      }
    } finally {
      busy.current = false;
      if (live.current) setSaving(false);
    }
  }
  useEffect(() => {
    if (
      !active ||
      !session ||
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
    let best = "";
    void analyse(
      [playBoard(session).fen()],
      (_, evaluation) => {
        best = evaluation.best;
      },
      abort.signal,
      session.options,
    )
      .then(async () => {
        if (abort.signal.aborted) return;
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
      confirmationTrigger.current?.focus();
      return;
    }
    if (focused) {
      setFocused(false);
      focusToggle.current?.focus({ preventScroll: true });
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
  const movePairs: { label: string; moves: string[] }[] = [];
  for (const move of playedMoves) {
    if (move.color === "w" || !movePairs.length) {
      const number = move.before.split(" ")[5];
      movePairs.push({
        label: move.color === "w" ? number + "." : number + "…",
        moves: [],
      });
    }
    movePairs.at(-1)?.moves.push(move.san);
  }
  const liveTurn =
    shown?.status === "in-progress" && !pending && !error
      ? board.turn()
      : undefined;
  function change(next: PlaySession) {
    controller.current?.abort();
    hintController.current?.abort();
    setThinking(false);
    setHinting(false);
    setHintText("");
    setDrawNotice("");
    void commit(next);
  }
  function requestHint(currentSession: PlaySession) {
    if (hinting || thinking || saving || pending || currentSession.clock)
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
    if (hinting || thinking || saving || pending) return;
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
          setDrawNotice("Stockfish declines the draw and plays on.");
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
        <div className="play-heading-actions">
          {session && (
            <button
              type="button"
              ref={focusToggle}
              aria-keyshortcuts={focusedPlay ? "Escape" : undefined}
              onClick={() => setFocused((value) => !value)}
            >
              {focusedPlay ? "Exit focused play" : "Focused play"}
            </button>
          )}
          <button
            className="play-library-link"
            disabled={saving || !!pending}
            onClick={close}
          >
            All play games
          </button>
        </div>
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
            {activePracticeSource?.kind === "coach"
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
          <label className="play-time-control">
            Time control
            <select
              value={timeControl}
              onChange={(event) => setTimeControl(event.target.value)}
            >
              <option value="untimed">Untimed</option>
              {playTimeControls.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="play-strength-control">
            <span>Opponent strength</span>
            <TabStrip
              label="Opponent strength"
              active={strength}
              items={playStrengthPresets.map((p) => ({
                id: p.id,
                label: p.label.split(" · ")[0],
              }))}
              onSelect={setStrength}
            />
          </div>
          {board.isGameOver() && (
            <p role="alert">
              This position has already ended. Choose another position to play.
            </p>
          )}
          {preset && (
            <small className="play-setup-note">
              The clock keeps running when you leave.
            </small>
          )}
          <ActionButton
            variant="primary"
            disabled={saving || board.isGameOver()}
            onClick={() =>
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
                        sessionType: isPractice
                          ? "position-practice"
                          : "new-game",
                        practiceSource: request.practiceSource,
                        priorFen: request.priorFen,
                        priorMoves: request.priorMoves,
                      }
                    : undefined,
                ),
              )
            }
          >
            Start game
          </ActionButton>
        </div>
      )}
      {shown && (
        <p className="play-status" role="status">
          {saving
            ? "Saving game…"
            : pending
              ? "Not saved — retry before leaving"
              : thinking
                ? "Engine thinking…"
                : shown.status === "completed"
                  ? `Game over · ${shown.endedBy === "timeout" ? "Time expired" : shown.endedBy === "resign" ? "Resigned" : shown.endedBy === "draw" ? "Draw agreed" : board.isCheckmate() ? "Checkmate" : "Draw"} · ${shown.result}`
                  : shown.status === "abandoned"
                    ? "Game ended"
                    : `${board.turn() === shown.side ? "Your turn" : "Engine turn"}${board.isCheck() ? " · Check" : ""} · Saved on this device`}
        </p>
      )}
      <div className="play-board-panel">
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
            <strong>Stockfish Lite</strong>
            <span>
              {shown
                ? describePlayStrength(shown.options)
                : (playStrengthPresets.find((p) => p.id === strength)?.label ??
                  "Local opponent")}
            </span>
          </div>
          {shown?.clock && (
            <PlayerClock
              clock={shown.clock}
              side={playerSide === "w" ? "b" : "w"}
              turn={board.turn()}
            />
          )}
        </div>
        <StudyBoard
          play
          fen={board.fen()}
          label="Play board"
          flipped={(shown?.side || side) === "b"}
          last={playedMoves.at(-1)}
          onMove={
            session &&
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
            <strong>You</strong>
            <span>{(shown?.side || side) === "w" ? "White" : "Black"}</span>
          </div>
          {shown?.clock && (
            <PlayerClock
              clock={shown.clock}
              side={playerSide}
              turn={board.turn()}
            />
          )}
        </div>
      </div>
      {shown && (
        <div className="play-details">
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
                      {moves.join(" ")}
                    </span>
                    {index < movePairs.length - 1 ? " " : ""}
                  </Fragment>
                ))
              : "No moves played"}
          </p>
          {(hintText || drawNotice) && (
            <p className="play-hint-banner">{hintText || drawNotice}</p>
          )}
          <div className="play-actions">
            <button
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
              <GameIcon name="undo" /> Undo
            </button>
            {!shown.clock && shown.status === "in-progress" && (
              <button
                type="button"
                className="primary play-hint-action"
                disabled={
                  saving ||
                  !!pending ||
                  thinking ||
                  hinting ||
                  board.turn() !== shown.side
                }
                onClick={() => requestHint(shown)}
              >
                <GameIcon name="practice" /> {hinting ? "Thinking…" : "Hint"}
              </button>
            )}
            <details className="play-game-menu">
              <summary>Game actions</summary>
              <div>
                <button
                  className="play-icon-action"
                  aria-label="Restart from starting position"
                  title="Restart from starting position"
                  disabled={saving || !!pending}
                  onClick={(event) => {
                    confirmationTrigger.current = event.currentTarget;
                    setConfirmation("restart");
                  }}
                >
                  <GameIcon name="refresh" /> Restart
                </button>
                <button
                  className="play-icon-action"
                  aria-label="End game"
                  title="End game"
                  disabled={
                    saving || !!pending || shown.status !== "in-progress"
                  }
                  onClick={(event) => {
                    confirmationTrigger.current = event.currentTarget;
                    setConfirmation("end");
                  }}
                >
                  <GameIcon name="end" /> End game
                </button>
                {shown.status === "in-progress" && (
                  <>
                    <button
                      type="button"
                      className="play-secondary"
                      disabled={saving || !!pending}
                      onClick={(event) => {
                        confirmationTrigger.current = event.currentTarget;
                        setConfirmation("resign");
                      }}
                    >
                      Resign
                    </button>
                    <button
                      type="button"
                      className="play-secondary"
                      disabled={saving || !!pending || thinking || hinting}
                      onClick={() => offerDraw(shown)}
                    >
                      Offer draw
                    </button>
                  </>
                )}
                <button
                  className="play-secondary"
                  onClick={() =>
                    downloadFile("chesslens-play.pgn", playPgn(shown))
                  }
                >
                  Export PGN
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
                  Review this game
                </button>
                {!isLearnSource && (
                  <button disabled={saving || !!pending} onClick={onOpenings}>
                    Practice an opening
                  </button>
                )}
                {appearance}
              </div>
            </details>
          </div>
        </div>
      )}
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
                  : confirmation === "resign"
                    ? "Resign this game? Stockfish will be awarded the win."
                    : "End this game? It will be kept in finished games."}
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
                          Date.now(),
                          shown.clock.incrementMs,
                        ),
                      updatedAt: Date.now(),
                    });
                  } else if (confirmation === "resign")
                    change(resignPlay(shown));
                  else
                    change({
                      ...shown,
                      status: "abandoned",
                      clock:
                        shown.clock &&
                        updatePlayClock(
                          shown.clock,
                          board.turn(),
                          Date.now(),
                          false,
                        ),
                      updatedAt: Date.now(),
                    });
                }}
              >
                Confirm{" "}
                {confirmation === "restart"
                  ? "restart"
                  : confirmation === "resign"
                    ? "resign"
                    : "end game"}
              </button>
              <button
                ref={keepPlayingButton}
                onClick={() => {
                  setConfirmation(null);
                  confirmationTrigger.current?.focus();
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
                  .then(() => setError(""))
                  .catch(() =>
                    setError(
                      "Could not add the saved game to the review library. Retry later.",
                    ),
                  )
              }
            >
              Retry library save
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

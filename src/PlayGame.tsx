import { useEffect, useRef, useState } from "react";
import { Chess, DEFAULT_POSITION } from "chess.js";
import { analyse } from "./engine";
import { StudyBoard } from "./StudyBoard";
import { downloadFile, newSession } from "./archiveLibrary";
import { saveGame } from "./reviewStorage";
import {
  advancePlay,
  listPlaySessions,
  newPlaySession,
  playBoard,
  playPgn,
  savePlaySession,
  undoPlayTurn,
  type PlaySession,
} from "./playStorage";
import "./play.css";
export type PlayRequest =
  { fen: string; source?: PlaySession["source"] } | { session: PlaySession };
export function PlayLibrary({
  onOpen,
}: {
  onOpen: (request: PlayRequest) => void;
}) {
  const [sessions, setSessions] = useState<PlaySession[]>([]),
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
      <p className="eyebrow">YOUR NEXT MOVE</p>
      <h1>New game</h1>
      <p className="muted">A fresh board. A local engine. Play at your pace.</p>
      <button onClick={() => onOpen({ fen: DEFAULT_POSITION })}>
        Play against Stockfish
      </button>
      <p>
        Autosaved on this device. Use Settings → Backup and restore to keep a
        copy or move games to another device.
      </p>
      {error && <p role="alert">{error}</p>}
      {(["in-progress", "finished"] as const).map((group) => (
        <div key={group}>
          <h3>{group === "in-progress" ? "In progress" : "Finished games"}</h3>
          {!sessions.some(
            (s) => (s.status === "in-progress") === (group === "in-progress"),
          ) && <p>No games yet.</p>}
          {sessions
            .filter(
              (s) => (s.status === "in-progress") === (group === "in-progress"),
            )
            .map((s) => (
              <div className="play-library-row" key={s.id}>
                <span>
                  {s.source ? "Position practice" : "New game"} ·{" "}
                  {s.moves.length} moves played · {s.status} ·{" "}
                  {new Date(s.updatedAt).toLocaleString()}
                </span>
                <button onClick={() => void resume(s.id)}>
                  {s.status === "in-progress"
                    ? "Resume game"
                    : "Open played game"}
                </button>
              </div>
            ))}
        </div>
      ))}
    </section>
  );
}
export function PlayGame({
  request,
  onClose,
  onReview,
  onBack,
  active,
  onSafetyChange,
}: {
  request: PlayRequest;
  active: boolean;
  onSafetyChange: (locked: boolean) => void;
  onBack: () => void;
  onClose: () => void;
  onReview: (pgn: string) => void;
}) {
  const [session, setSession] = useState<PlaySession | null>(
    "session" in request ? request.session : null,
  );
  const [side, setSide] = useState<"w" | "b">(
    "fen" in request ? new Chess(request.fen).turn() : request.session.side,
  );
  const [saving, setSaving] = useState(false),
    [thinking, setThinking] = useState(false),
    [error, setError] = useState("");
  const [pending, setPending] = useState<PlaySession | null>(null),
    [retry, setRetry] = useState(0);
  const controller = useRef<AbortController | null>(null),
    busy = useRef(false);
  const [confirmation, setConfirmation] = useState<"restart" | "end" | null>(
    null,
  );
  const [focused, setFocused] = useState(false);
  const focusToggle = useRef<HTMLButtonElement>(null);
  const live = useRef(true);
  const focusedPlay = active && focused && !!session;
  useEffect(() => {
    if (!active) setFocused(false);
  }, [active]);
  useEffect(() => {
    if (!focusedPlay) return;
    function exitOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (confirmation) {
        setConfirmation(null);
      } else {
        setFocused(false);
        focusToggle.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", exitOnEscape);
    return () => window.removeEventListener("keydown", exitOnEscape);
  }, [focusedPlay, confirmation]);
  useEffect(() => {
    onSafetyChange(saving || !!pending);
    return () => onSafetyChange(false);
  }, [saving, pending, onSafetyChange]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    live.current = true;

    return () => {
      live.current = false;
      controller.current?.abort();
      previous?.focus();
    };
  }, []);
  async function archive(s: PlaySession) {
    await saveGame(
      { ...newSession(playPgn(s), s.options), source: "pgn" },
      s.source ? "Played from position" : "Played against engine",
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
      playBoard(session).turn() === session.side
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
  function change(next: PlaySession) {
    controller.current?.abort();
    setThinking(false);
    void commit(next);
  }
  function close() {
    if (saving || pending) return;
    controller.current?.abort();
    onClose();
  }
  return (
    <section
      className="play-workspace"
      aria-label="Play chess"
      data-play-focus={focusedPlay || undefined}
    >
      <div className="games-heading">
        <h2>
          {focusedPlay
            ? "Focused play"
            : shown?.source || ("source" in request && request.source)
              ? "Play from this position"
              : "Play a new game"}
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
        {(("source" in request && request.source) || shown?.source) && (
          <button className="back-to-review" onClick={onBack}>
            Back to review
          </button>
        )}
        <p className="muted">
          {shown
            ? "Your game is saved after every move."
            : "Choose your side, then start when you are ready."}
        </p>
      </div>
      {!session && !pending && (
        <div className="play-setup">
          <label>
            Play as{" "}
            <select
              aria-label="Play as"
              value={side}
              onChange={(e) => setSide(e.target.value as "w" | "b")}
            >
              <option value="w">White</option>
              <option value="b">Black</option>
            </select>
          </label>
          {board.isGameOver() && (
            <p role="alert">
              This position has already ended. Return to review to choose
              another position.
            </p>
          )}
          <p>
            Opponent: Stockfish Lite. Evaluations and suggestions stay hidden
            during play.
          </p>
          <button
            disabled={saving || board.isGameOver()}
            onClick={() =>
              void commit(
                newPlaySession(
                  "fen" in request ? request.fen : DEFAULT_POSITION,
                  side,
                  "source" in request ? request.source : undefined,
                ),
              )
            }
          >
            Start game
          </button>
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
                  ? `Game over · ${board.isCheckmate() ? "Checkmate" : "Draw"} · ${shown.result}`
                  : shown.status === "abandoned"
                    ? "Game ended"
                    : `${board.turn() === shown.side ? "Your turn" : "Engine turn"}${board.isCheck() ? " · Check" : ""} · Saved on this device`}
        </p>
      )}
      <div className="play-board-panel">
        <div className="play-player">
          <strong>Stockfish Lite</strong>
          <span>Local opponent</span>
        </div>
        <StudyBoard
          play
          fen={board.fen()}
          label="Play board"
          flipped={(shown?.side || side) === "b"}
          last={board.history({ verbose: true }).at(-1)}
          onMove={
            session &&
            session.status === "in-progress" &&
            board.turn() === session.side &&
            !saving &&
            !pending &&
            !thinking &&
            !error
              ? (move) => change(advancePlay(session, move))
              : undefined
          }
        />
        <div className="play-player">
          <strong>You</strong>
          <span>{(shown?.side || side) === "w" ? "White" : "Black"}</span>
        </div>
      </div>
      {shown && (
        <div className="play-details">
          <p className="play-moves" aria-label="Played moves">
            {board.history().join(" ") || "No moves played"}
          </p>
          {shown.source && (
            <p className="play-source">
              Started from a position in your review. The original game is
              unchanged.
            </p>
          )}
          <div className="play-actions">
            <button
              disabled={saving || !!pending || !shown.moves.length}
              onClick={() => change(undoPlayTurn(shown))}
            >
              Undo turn
            </button>
            <details className="play-menu">
              <summary>Game actions</summary>
              <button
                disabled={saving || !!pending}
                onClick={() => setConfirmation("restart")}
              >
                Restart from starting position
              </button>
              <button
                disabled={saving || !!pending || shown.status !== "in-progress"}
                onClick={() => setConfirmation("end")}
              >
                End game
              </button>
            </details>
            <button
              className="play-secondary"
              onClick={() => downloadFile("chesslens-play.pgn", playPgn(shown))}
            >
              Export PGN
            </button>
            <button
              className="play-secondary"
              disabled={saving || !!pending || !shown.moves.length}
              onClick={() => {
                controller.current?.abort();
                onReview(playPgn(shown));
              }}
            >
              Review this game
            </button>
          </div>
        </div>
      )}
      {(confirmation || error || pending) && (
        <div className="play-feedback">
          {confirmation && shown && (
            <div
              className="play-confirmation"
              role="group"
              aria-label="Confirm game action"
            >
              <p>
                {confirmation === "restart"
                  ? "Restart this game? The current moves will be cleared."
                  : "End this game? It will be kept in finished games."}
              </p>
              <button
                disabled={saving || !!pending}
                onClick={() => {
                  setConfirmation(null);
                  if (confirmation === "restart")
                    change({
                      ...shown,
                      moves: [],
                      status: new Chess(shown.startingFen).isGameOver()
                        ? "completed"
                        : "in-progress",
                      result: newPlaySession(shown.startingFen).result,
                      updatedAt: Date.now(),
                    });
                  else
                    change({
                      ...shown,
                      status: "abandoned",
                      updatedAt: Date.now(),
                    });
                }}
              >
                Confirm {confirmation === "restart" ? "restart" : "end game"}
              </button>
              <button onClick={() => setConfirmation(null)}>
                Keep playing
              </button>
            </div>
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
    </section>
  );
}

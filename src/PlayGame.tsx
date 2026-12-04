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
      <h2>Play games</h2>
      <button onClick={() => onOpen({ fen: DEFAULT_POSITION })}>
        New game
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
}: {
  request: PlayRequest;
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
    busy = useRef(false),
    dialog = useRef<HTMLDialogElement>(null);
  const live = useRef(true);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    live.current = true;
    dialog.current?.showModal();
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
  }, [session, saving, pending, retry]);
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
    <dialog
      ref={dialog}
      className="play-dialog"
      aria-label="Play chess"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="games-heading">
        <h2>
          {shown?.source || ("source" in request && request.source)
            ? "Play from this position"
            : "Play a new game"}
        </h2>
        <button disabled={saving || !!pending} onClick={close}>
          Return to review
        </button>
      </div>
      <p>
        Games autosave in this browser. Full backups are available in Settings →
        Backup and restore.
      </p>
      {!session && !pending && (
        <div>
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
          <p>
            Opponent: Stockfish Lite. Evaluations and suggestions stay hidden
            during play.
          </p>
          <button
            disabled={saving}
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
      <StudyBoard
        key={board.fen()}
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
      {shown && (
        <>
          <p role="status">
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
          <p className="play-moves" aria-label="Played moves">
            {board.history().join(" ") || "No moves played"}
          </p>
          {shown.source && (
            <p>
              Started from position {shown.source.ply + 1} in the original
              review.
            </p>
          )}
          <div className="play-actions">
            <button
              disabled={saving || !!pending || !shown.moves.length}
              onClick={() => change(undoPlayTurn(shown))}
            >
              Undo turn
            </button>
            <button
              disabled={saving || !!pending}
              onClick={() => {
                controller.current?.abort();
                setThinking(false);
                void commit({
                  ...shown,
                  moves: [],
                  status: new Chess(shown.startingFen).isGameOver()
                    ? "completed"
                    : "in-progress",
                  result: newPlaySession(shown.startingFen).result,
                  updatedAt: Date.now(),
                });
              }}
            >
              Restart from starting position
            </button>
            <button
              disabled={saving || !!pending || shown.status !== "in-progress"}
              onClick={() =>
                change({ ...shown, status: "abandoned", updatedAt: Date.now() })
              }
            >
              End game
            </button>
            <button
              onClick={() => downloadFile("chesslens-play.pgn", playPgn(shown))}
            >
              Export PGN
            </button>
            <button
              disabled={saving || !!pending || !shown.moves.length}
              onClick={() => {
                controller.current?.abort();
                onReview(playPgn(shown));
              }}
            >
              Review this game
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {pending && (
        <>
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
    </dialog>
  );
}

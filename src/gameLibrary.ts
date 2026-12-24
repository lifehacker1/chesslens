import {
  describePlaySource,
  describePlayStrength,
  playBoard,
  playPgn,
  resolvePlaySessionType,
  settlePlayTimeout,
  type PlaySession,
} from "./playStorage";
import type { SavedGame } from "./reviewStorage";
import { headers } from "./useLibrary";
import { playedDate } from "./weaknessPatterns";

export function libraryRows(
  saved: SavedGame[],
  played: PlaySession[],
  now = Date.now(),
) {
  const byPgn = new Map(saved.map((g) => [g.id, g]));
  const playIds = new Set(played.map((p) => p.id));
  const joined = new Set<string>();
  const rows = played.map((stored) => {
    const play = settlePlayTimeout(stored, now);
    const pgn = playPgn(play);
    const review = byPgn.get(pgn);
    if (review) joined.add(review.id);
    return libraryRow(pgn, review, play);
  });
  for (const game of saved) {
    if (joined.has(game.id)) continue;
    if (playIds.has(headers(game.session.pgn).ChessLensId)) continue;
    rows.push(libraryRow(game.session.pgn, game));
  }
  return rows;
}

function libraryRow(pgn: string, saved?: SavedGame, play?: PlaySession) {
  const h = headers(pgn);
  const players = [h.White || "White", h.Black || "Black"].join(" vs ");
  const source =
    play || saved?.session.sessionType
      ? "ChessLens"
      : saved?.session.source === "chesscom" ||
          /^https?:\/\/(?:www\.)?chess\.com\//i.test(saved?.sourceUrl || "")
        ? "Chess.com"
        : "PGN import";
  const type =
    (play ? resolvePlaySessionType(play) : saved?.session.sessionType) ===
    "position-practice"
      ? "Position practice"
      : "Standard";
  const practice = play && describePlaySource(play);
  const title =
    play?.title ||
    saved?.name ||
    (practice ? "Position practice · " + practice : undefined) ||
    players;
  const result = h.Result || "*";
  const status = play
    ? play.status === "in-progress"
      ? "In progress"
      : "Completed"
    : result !== "*"
      ? "Completed"
      : "Unknown";
  const date = play?.updatedAt ?? (saved && playedDate(saved, h)) ?? 0;
  const dateLabel =
    play || saved?.playedAt
      ? new Date(date).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : date
        ? h.UTCDate || h.Date
        : "Date unknown";
  const tc = h.TimeControl;
  const control =
    tc === "1/86400"
      ? "1 day/move"
      : (play && !play.clock) || tc === "-"
        ? "Untimed"
        : tc && /^\d+(\+\d+)?$/.test(tc)
          ? Number(tc.split("+")[0]) / 60 +
            (tc.includes("+") ? "+" + tc.split("+")[1] : " min")
          : tc || saved?.timeClass || "Unknown";
  return {
    id: play ? "play:" + play.id : saved!.id,
    title,
    players,
    h,
    pgn,
    play,
    saved,
    date,
    dateLabel,
    control,
    source,
    type,
    status,
    result,
  };
}
export type LibraryRow = ReturnType<typeof libraryRow>;

export function playDetails(play: PlaySession) {
  const date = (ts: number) => new Date(ts).toLocaleString();
  const board = playBoard(play);
  const reason =
    play.endedBy === "resign"
      ? "Resignation"
      : play.endedBy === "draw"
        ? "Draw agreed"
        : play.endedBy === "timeout"
          ? "Time expired"
          : play.status === "abandoned"
            ? "Ended by player"
            : board.isCheckmate()
              ? "Checkmate"
              : board.isStalemate()
                ? "Stalemate"
                : board.isDraw()
                  ? "Draw"
                  : undefined;
  return {
    Engine: play.options.engine.name,
    Strength: describePlayStrength(play.options,play.targetElo),
    Started: date(play.createdAt),
    "Last played": date(play.updatedAt),
    Ended: play.status !== "in-progress" ? date(play.updatedAt) : undefined,
    Termination: reason,
    "Practice source": describePlaySource(play),
    "Starting position":
      resolvePlaySessionType(play) === "position-practice"
        ? play.startingFen
        : undefined,
  };
}

import { GamePlayers } from "./GameWinner";
import { useEffect, useState } from "react";
import { parseGame } from "./game";
import { GameIcon } from "./GameIcon";
import { MasterGameReplay } from "./MasterGameReplay";
import { useHistoryBack } from "./appHistory";
import { ActionButton } from "./uiPrimitives";

interface Player {
  id: string;
  name: string;
  country: string;
  rating: number;
}

interface RecordedGame {
  id: string;
  white: string;
  black: string;
  players: string[];
  event: string;
  eventName: string;
  date: string;
  result: string;
  source: string;
}

interface MasterIndex {
  ratingMonth: string;
  ratingSource: string;
  players: Player[];
  games: RecordedGame[];
}

async function readStatic<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(
    `${import.meta.env.BASE_URL}data/masters/${path}`,
    { signal },
  );
  if (!response.ok) throw Error("Catalogue download failed.");
  return response.json();
}

function searchText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/,/g, "")
    .toLowerCase();
}

function displayName(name: string) {
  const [family, given] = name.split(", ");
  return given ? `${given} ${family}` : name;
}

function broadcastRound(source: string) {
  // PGN Round can be a feed-wide index, not the number advertised to viewers.
  const slug = source.match(
    /^https:\/\/lichess\.org\/broadcast\/[\w-]+\/([\w-]+)\/[\w]+\/[\w]+$/,
  )?.[1];
  if (!slug) return undefined;
  const round = slug.match(
    /^(?:(quarterfinals|semifinals|finals?|round-\d+)-)?(game-\d+|round-\d+|armageddon)(?:-(blitz|rapid|classical))?$/,
  );
  if (!round) return undefined;
  return round
    .slice(1)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1).replaceAll("-", " "))
    .join(" · ");
}

export function CurrentMasters({
  active,
  onReviewGame,
}: {
  active: boolean;
  onReviewGame: (pgn: string, ply: number) => void;
}) {
  const [index, setIndex] = useState<MasterIndex>();
  const [player, setPlayer] = useState<Player>();
  const [game, setGame] = useState<RecordedGame>();
  const [replay, setReplay] = useState<{
    pgn: string;
    parsed: ReturnType<typeof parseGame>;
  }>();
  const [ply, setPly] = useState(0);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  function back() {
    setError("");
    if (game) {
      setGame(undefined);
      setReplay(undefined);
    } else setPlayer(undefined);
  }
  useHistoryBack(active && !!player, back, game ? 6 : 5);

  useEffect(() => {
    if (index) return;
    const controller = new AbortController();
    void readStatic<MasterIndex>("index.json", controller.signal)
      .then(setIndex)
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load current players.");
      });
    return () => controller.abort();
  }, [index, retry]);

  useEffect(() => {
    if (!game) return;
    const controller = new AbortController();
    void readStatic<Record<string, string>>(
      `events/${game.event}.json`,
      controller.signal,
    )
      .then((games) => {
        const pgn = games[game.id];
        const parsed = parseGame(pgn);
        if (!controller.signal.aborted) setReplay({ pgn, parsed });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load this game.");
      });
    return () => controller.abort();
  }, [game, retry]);

  if (error)
    return (
      <div className="learning-actions">
        <p role="alert">{error}</p>
        {game && <ActionButton onClick={back}>Back to player</ActionButton>}
        <ActionButton
          onClick={() => {
            setError("");
            setRetry((n) => n + 1);
          }}
        >
          Retry
        </ActionButton>
      </div>
    );
  if (!index) return <p role="status">Loading current players…</p>;
  if (game) {
    const round = broadcastRound(game.source);
    return (
      <section className="master-archive-profile">
        <ActionButton onClick={back}>
          <GameIcon name="previous" /> Back to player
        </ActionButton>
        <h2>
          <GamePlayers
            white={game.white}
            black={game.black}
            result={game.result}
          />
        </h2>
        <p className="muted">
          {game.eventName} · {game.date} · {game.result}
          {round && <> · {round}</>}
        </p>
        {!replay ? (
          <p role="status">Loading game…</p>
        ) : (
          <MasterGameReplay
            {...replay.parsed}
            ply={ply}
            onPly={setPly}
            label="Tournament game board"
            onReview={() => onReviewGame(replay.pgn, ply)}
          />
        )}
        <a href={game.source} target="_blank" rel="noreferrer">
          Lichess broadcast
        </a>
        <a
          href="https://creativecommons.org/licenses/by-sa/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          Game data license · CC BY-SA 4.0
        </a>
      </section>
    );
  }

  if (player) {
    const games = index.games.filter((entry) =>
      entry.players.includes(player.id),
    );
    return (
      <section className="master-archive-profile">
        <ActionButton onClick={back}>
          <GameIcon name="previous" /> Back to current players
        </ActionButton>
        <h2>{displayName(player.name)}</h2>
        <p>
          GM · {player.country} · {player.rating} classical
        </p>
        <a
          href={`https://ratings.fide.com/profile/${player.id}`}
          target="_blank"
          rel="noreferrer"
        >
          FIDE profile and achievements
        </a>
        <div className="master-games-list">
          {games.map((entry) => {
            const round = broadcastRound(entry.source);
            return (
              <button
                type="button"
                className="master-game-row"
                key={entry.id}
                aria-label={`${entry.white} vs ${entry.black} · ${entry.eventName} · ${entry.date} · ${entry.result}${round ? ` · ${round}` : ""}${entry.result === "1-0" ? ` · Winner: ${entry.white}` : entry.result === "0-1" ? ` · Winner: ${entry.black}` : ""}`}
                onClick={() => {
                  setPly(0);
                  setGame(entry);
                }}
              >
                <span className="master-game-row-text">
                  <strong>
                    <GamePlayers
                      white={entry.white}
                      black={entry.black}
                      result={entry.result}
                    />
                  </strong>
                  <small>
                    {entry.eventName} · {entry.date} · {entry.result}
                  </small>
                  {round && <small>{round}</small>}
                </span>
                <GameIcon name="next" />
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const players = index.players.filter((entry) =>
    searchText(
      `${displayName(entry.name)} ${entry.name} ${entry.country}`,
    ).includes(searchText(query.trim())),
  );
  return (
    <>
      <div className="master-archive-tools">
        <input
          type="search"
          aria-label="Search current players"
          placeholder="Search current players"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <small>
          Classical ratings ·{" "}
          <a href={index.ratingSource}>{index.ratingMonth}</a>
        </small>
      </div>
      <div className="master-games-list">
        {players.map((entry) => (
          <button
            type="button"
            key={entry.id}
            className="master-game-row"
            onClick={() => setPlayer(entry)}
          >
            <span className="master-game-row-text">
              <strong>{displayName(entry.name)}</strong>
              <small>
                GM · {entry.country} · {entry.rating}
              </small>
            </span>
            <GameIcon name="next" />
          </button>
        ))}
        {!players.length && <p role="status">No players match your search.</p>}
      </div>
    </>
  );
}

import { GamePlayers } from "./GameWinner";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseGame } from "./game";
import { GameIcon } from "./GameIcon";
import { MasterGameReplay } from "./MasterGameReplay";
import { useHistoryBack } from "./appHistory";
import { ActionButton, ActionGroup, TabStrip } from "./uiPrimitives";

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
  shard?: string;
  eventName: string;
  date: string;
  result: string;
  source: string;
  eco?: string;
  opening?: string;
  plies?: number;
}

interface MasterIndex {
  ratingMonth: string;
  ratingSource: string;
  players: Player[];
  games: RecordedGame[];
}

const PAGE_SIZE = 30;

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

function PaginationBar({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (next: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <ActionGroup className="board-controls" aria-label="Catalogue pagination">
      <ActionButton disabled={page <= 0} onClick={() => onPage(page - 1)}>
        Previous
      </ActionButton>
      <small className="muted">
        Page {page + 1} of {pages} ({total} total)
      </small>
      <ActionButton
        disabled={page + 1 >= pages}
        onClick={() => onPage(page + 1)}
      >
        Next
      </ActionButton>
    </ActionGroup>
  );
}

export function CurrentMasters({
  active,
  onReviewGame,
}: {
  active: boolean;
  onReviewGame: (pgn: string, ply: number) => void;
}) {
  const [index, setIndex] = useState<MasterIndex>();
  const [browseMode, setBrowseMode] = useState<"players" | "games">("players");
  const [player, setPlayer] = useState<Player>();
  const [game, setGame] = useState<RecordedGame>();
  const [replay, setReplay] = useState<{
    pgn: string;
    parsed: ReturnType<typeof parseGame>;
  }>();
  const [ply, setPly] = useState(0);
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState<
    "all" | "1-0" | "0-1" | "1/2-1/2"
  >("all");
  const [page, setPage] = useState(0);
  const [playerPage, setPlayerPage] = useState(0);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const shardCache = useRef(new Map<string, Record<string, string>>());

  function back() {
    setError("");
    if (game) {
      setGame(undefined);
      setReplay(undefined);
    } else setPlayer(undefined);
  }
  useHistoryBack(active && (!!player || !!game), back, game ? 6 : 5);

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
    const shardId = game.shard || game.event;
    const cachedShard = shardCache.current.get(shardId);
    if (cachedShard && cachedShard[game.id]) {
      const pgn = cachedShard[game.id];
      setReplay({ pgn, parsed: parseGame(pgn) });
      return;
    }
    const controller = new AbortController();
    void readStatic<Record<string, string>>(
      `events/${shardId}.json`,
      controller.signal,
    )
      .then((games) => {
        shardCache.current.set(shardId, games);
        const pgn = games[game.id];
        const parsed = parseGame(pgn);
        if (!controller.signal.aborted) setReplay({ pgn, parsed });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load this game.");
      });
    return () => controller.abort();
  }, [game, retry]);

  const normalizedQuery = searchText(query.trim());
  const filteredPlayers = useMemo(
    () =>
      (index?.players ?? []).filter((entry) =>
        searchText(
          `${displayName(entry.name)} ${entry.name} ${entry.country}`,
        ).includes(normalizedQuery),
      ),
    [index, normalizedQuery],
  );

  const filteredAllGames = useMemo(
    () =>
      (index?.games ?? []).filter(
        (entry) =>
          (resultFilter === "all" || entry.result === resultFilter) &&
          searchText(
            `${entry.white} ${entry.black} ${entry.eventName} ${entry.date} ${entry.eco ?? ""} ${entry.opening ?? ""}`,
          ).includes(normalizedQuery),
      ),
    [index, normalizedQuery, resultFilter],
  );

  if (error)
    return (
      <div className="learning-actions">
        <p role="alert">{error}</p>
        {game && (
          <ActionButton onClick={back}>
            {player ? "Back to player" : "Back to games"}
          </ActionButton>
        )}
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
          <GameIcon name="previous" />{" "}
          {player ? "Back to player" : "Back to games"}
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
          {game.eco && <> · {game.eco}</>}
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

  function renderGameRow(entry: RecordedGame) {
    const round = broadcastRound(entry.source);
    return (
      <button
        type="button"
        className="master-game-row"
        key={entry.id}
        aria-label={`${entry.white} vs ${entry.black} · ${entry.eventName} · ${entry.date} · ${entry.result}${round ? ` · ${round}` : ""}${entry.result === "1-0" ? ` · Winner: ${entry.white}` : entry.result === "0-1" ? ` · Winner: ${entry.black}` : ""}`}
        onClick={() => {
          setPly(0);
          setReplay(undefined);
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
          {(round || entry.eco) && (
            <small>
              {[
                round,
                entry.eco && `${entry.eco} ${entry.opening ?? ""}`.trim(),
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          )}
        </span>
        <GameIcon name="next" />
      </button>
    );
  }

  if (player) {
    const games = index.games.filter((entry) =>
      entry.players.includes(player.id),
    );
    const pagedPlayerGames = games.slice(
      playerPage * PAGE_SIZE,
      (playerPage + 1) * PAGE_SIZE,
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
          {pagedPlayerGames.map(renderGameRow)}
        </div>
        <PaginationBar
          page={playerPage}
          total={games.length}
          onPage={setPlayerPage}
        />
      </section>
    );
  }

  const pagedPlayers = filteredPlayers.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  );
  const pagedGames = filteredAllGames.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  );

  return (
    <>
      <div className="master-archive-tools">
        <TabStrip
          label="Current masters view"
          active={browseMode}
          items={[
            { id: "players", label: `Players (${index.players.length})` },
            { id: "games", label: `All games (${index.games.length})` },
          ]}
          onSelect={(mode) => {
            setBrowseMode(mode);
            setPage(0);
          }}
        />
        <div className="master-search-row">
          <input
            type="search"
            aria-label={
              browseMode === "players"
                ? "Search current players"
                : "Search tournament games"
            }
            placeholder={
              browseMode === "players"
                ? "Search current players"
                : "Search games or ECO"
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
          {browseMode === "games" && (
            <select
              aria-label="Game result filter"
              value={resultFilter}
              onChange={(event) => {
                setResultFilter(
                  event.target.value as "all" | "1-0" | "0-1" | "1/2-1/2",
                );
                setPage(0);
              }}
            >
              <option value="all">All results</option>
              <option value="1-0">1-0</option>
              <option value="0-1">0-1</option>
              <option value="1/2-1/2">Draw</option>
            </select>
          )}
        </div>
        <small>
          Classical ratings ·{" "}
          <a href={index.ratingSource}>{index.ratingMonth}</a>
        </small>
      </div>
      {browseMode === "players" ? (
        <>
          <div className="master-games-list">
            {pagedPlayers.map((entry) => (
              <button
                type="button"
                key={entry.id}
                className="master-game-row"
                onClick={() => {
                  setPlayerPage(0);
                  setPlayer(entry);
                }}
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
            {!filteredPlayers.length && (
              <p role="status">No players match your search.</p>
            )}
          </div>
          <PaginationBar
            page={page}
            total={filteredPlayers.length}
            onPage={setPage}
          />
        </>
      ) : (
        <>
          <div className="master-games-list">
            {pagedGames.map(renderGameRow)}
            {!filteredAllGames.length && (
              <p role="status">No tournament games match your search.</p>
            )}
          </div>
          <PaginationBar
            page={page}
            total={filteredAllGames.length}
            onPage={setPage}
          />
        </>
      )}
    </>
  );
}

import { GamePlayers } from "./GameWinner";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { parseGame } from "./game";
import { GameIcon } from "./GameIcon";
import { MasterGameReplay } from "./MasterGameReplay";
import { MasterPlayerDownload } from "./MasterPlayerDownload";
import { useHistoryBack } from "./appHistory";
import { ActionButton, ActionGroup, TabStrip } from "./uiPrimitives";
import {
  ALL_MASTER_DATES,
  filterMasterDates,
  groupMasterDatePage,
  masterDateLabel,
  masterDateOptions,
  masterDateScopeLabel,
} from "./masterDateGroups";

import {
  loadMasterRelease,
  loadMasterShard,
  listSavedMasterPlayers,
  type SavedMasterPlayer,
  type MasterCatalogue,
  type Player,
  type RecordedGame,
  type MasterRelease,
} from "./masterPack";

const PAGE_SIZE = 30;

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

function MasterDateFilter({
  games,
  value,
  onChange,
}: {
  games: readonly RecordedGame[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { years, months, undated } = useMemo(
    () => masterDateOptions(games),
    [games],
  );
  return (
    <select
      className="master-date-filter"
      aria-label="Game date filter"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value={ALL_MASTER_DATES}>All dates</option>
      {!!years.length && (
        <optgroup label="Year">
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </optgroup>
      )}
      {!!months.length && (
        <optgroup label="Month">
          {months.map((month) => (
            <option key={month} value={month}>
              {masterDateLabel(month)}
            </option>
          ))}
        </optgroup>
      )}
      {undated && <option value="undated">Undated</option>}
    </select>
  );
}

export function CurrentMasters({
  active,
  onReviewGame,
}: {
  active: boolean;
  onReviewGame: (pgn: string, ply: number) => void;
}) {
  const [catalogue, setCatalogue] = useState<MasterCatalogue | "downloads">(
    "starter",
  );
  const [release, setRelease] = useState<MasterRelease>();
  const index =
    release &&
    (catalogue === "downloads"
      ? release.savedVersion
      : release.catalogue === catalogue)
      ? release.index
      : undefined;
  const [saved, setSaved] = useState<{
    players: SavedMasterPlayer[];
    unavailable: number;
  }>();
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
  const [dateFilter, setDateFilter] = useState(ALL_MASTER_DATES);
  const [playerDateFilter, setPlayerDateFilter] = useState(ALL_MASTER_DATES);
  const [savedDateScope, setSavedDateScope] = useState<string>();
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
    } else {
      setPlayer(undefined);
      setSavedDateScope(undefined);
      if (catalogue === "downloads") {
        setRelease(undefined);
        setSaved(undefined);
        shardCache.current.clear();
      }
    }
  }
  useHistoryBack(active && (!!player || !!game), back, game ? 6 : 5);

  useEffect(() => {
    if (index || !active || catalogue === "downloads") return;
    const controller = new AbortController();
    void loadMasterRelease(controller.signal, catalogue)
      .then((next) => {
        if (!controller.signal.aborted) setRelease(next);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load current players.");
      });
    return () => controller.abort();
  }, [active, index, retry, catalogue]);

  useEffect(() => {
    if (!active || catalogue !== "downloads" || player || game) return;
    const controller = new AbortController();
    setSaved(undefined);
    void listSavedMasterPlayers(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSaved(result);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load downloaded players.");
      });
    return () => controller.abort();
  }, [active, catalogue, player, game, retry]);

  useEffect(() => {
    if (!active || !game || !release) return;
    const shardId = game.shard || game.event;
    const cacheKey = release.manifest.version + "/" + shardId;
    const cachedShard = shardCache.current.get(cacheKey);
    if (cachedShard && cachedShard[game.id]) {
      const pgn = cachedShard[game.id];
      setReplay({ pgn, parsed: parseGame(pgn) });
      return;
    }
    const controller = new AbortController();
    void loadMasterShard(release, shardId, controller.signal)
      .then((games) => {
        if (controller.signal.aborted) return;
        shardCache.current.set(cacheKey, games);
        const pgn = games[game.id];
        const parsed = parseGame(pgn);
        if (!controller.signal.aborted) setReplay({ pgn, parsed });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load this game.");
      });
    return () => controller.abort();
  }, [active, game, release, retry]);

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
      filterMasterDates(
        (index?.games ?? []).filter(
          (entry) =>
            (resultFilter === "all" || entry.result === resultFilter) &&
            searchText(
              `${entry.white} ${entry.black} ${entry.eventName} ${entry.date} ${entry.eco ?? ""} ${entry.opening ?? ""}`,
            ).includes(normalizedQuery),
        ),
        dateFilter,
      ),
    [index, normalizedQuery, resultFilter, dateFilter],
  );

  function selectCatalogue(next: MasterCatalogue | "downloads") {
    if (next === catalogue) return;
    setCatalogue(next);
    setRelease(undefined);
    setSaved(undefined);
    setPlayer(undefined);
    setGame(undefined);
    setReplay(undefined);
    setPly(0);
    setQuery("");
    setBrowseMode("players");
    setResultFilter("all");
    setDateFilter(ALL_MASTER_DATES);
    setPlayerDateFilter(ALL_MASTER_DATES);
    setSavedDateScope(undefined);
    setPage(0);
    setPlayerPage(0);
    setError("");
    shardCache.current.clear();
  }
  const catalogueNav = (
    <TabStrip
      label="Master game catalogue"
      className="master-catalogue-switch"
      active={catalogue}
      items={[
        { id: "starter", label: "Starter" },
        { id: "pilot", label: "Expanded" },
        { id: "downloads", label: "Downloads" },
      ]}
      onSelect={selectCatalogue}
    />
  );

  if (error)
    return (
      <>
        {!player && !game && catalogueNav}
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
      </>
    );
  if (catalogue === "downloads" && !player && !game) {
    return (
      <>
        {catalogueNav}
        {!saved ? (
          <p role="status">Loading downloaded players…</p>
        ) : (
          <div className="master-games-list">
            {saved.unavailable > 0 && (
              <p role="status">
                {saved.unavailable} saved download records could not be opened.
                Catalogue files may have been evicted.
              </p>
            )}
            {!saved.players.length && (
              <p role="status">
                No downloaded players available. Open a player in Starter or
                Expanded to download games.
              </p>
            )}
            {saved.players.map((entry) => (
              <button
                type="button"
                className="master-game-row"
                key={
                  entry.release.manifest.version +
                  ":" +
                  entry.player.id +
                  ":" +
                  (entry.dateScope ?? "all")
                }
                onClick={() => {
                  shardCache.current.clear();
                  setRelease(entry.release);
                  setPlayerPage(0);
                  setSavedDateScope(entry.dateScope);
                  setPlayerDateFilter(entry.dateScope ?? ALL_MASTER_DATES);
                  setPlayer(entry.player);
                }}
              >
                <span className="master-game-row-text">
                  <strong>{displayName(entry.player.name)}</strong>
                  <small>
                    {masterDateScopeLabel(entry.dateScope)} · {entry.gameCount}{" "}
                    games in saved pack · {entry.release.manifest.gameCount}
                    -game catalogue
                  </small>
                  <small>
                    Version {entry.release.manifest.version.slice(0, 8)}
                  </small>
                </span>
                <GameIcon name="next" />
              </button>
            ))}
          </div>
        )}
      </>
    );
  }
  if (!index)
    return (
      <>
        {catalogueNav}
        <p role="status">Loading current players…</p>
      </>
    );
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
        data-master-game-date={entry.date}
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

  function renderDateGroups(games: readonly RecordedGame[]) {
    return groupMasterDatePage(games).map((group) => (
      <Fragment key={group.key}>
        <h3 className="master-date-heading" data-master-date-group={group.key}>
          {group.label}
        </h3>
        {group.games.map(renderGameRow)}
      </Fragment>
    ));
  }

  if (player) {
    const playerGames = index.games.filter((entry) =>
      entry.players.includes(player.id),
    );
    const games = filterMasterDates(
      playerGames,
      savedDateScope ?? playerDateFilter,
    );
    const downloadDateScope =
      catalogue === "downloads"
        ? savedDateScope
        : playerDateFilter === ALL_MASTER_DATES
          ? undefined
          : playerDateFilter;
    const pagedPlayerGames = games.slice(
      playerPage * PAGE_SIZE,
      (playerPage + 1) * PAGE_SIZE,
    );
    return (
      <section className="master-archive-profile">
        <ActionButton onClick={back}>
          <GameIcon name="previous" />{" "}
          {catalogue === "downloads"
            ? "Back to downloads"
            : "Back to current players"}
        </ActionButton>
        <h2>{displayName(player.name)}</h2>
        {catalogue === "downloads" && (
          <small>
            Saved {release?.manifest.gameCount}-game catalogue ·{" "}
            {release?.manifest.version.slice(0, 8)}
            {savedDateScope && <> · {masterDateScopeLabel(savedDateScope)}</>}
          </small>
        )}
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
        {!savedDateScope && (
          <MasterDateFilter
            games={playerGames}
            value={playerDateFilter}
            onChange={(next) => {
              setPlayerDateFilter(next);
              setPlayerPage(0);
            }}
          />
        )}
        {active && release && (
          <MasterPlayerDownload
            key={
              release.manifest.version +
              ":" +
              player.id +
              ":" +
              (downloadDateScope ?? "all")
            }
            release={release}
            playerId={player.id}
            dateScope={downloadDateScope}
            onRemoved={() => shardCache.current.clear()}
          />
        )}
        <div className="master-games-list">
          {renderDateGroups(pagedPlayerGames)}
          {!games.length && <p role="status">No games match this date.</p>}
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
      {catalogueNav}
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
          {browseMode === "games" && (
            <MasterDateFilter
              games={index.games}
              value={dateFilter}
              onChange={(next) => {
                setDateFilter(next);
                setPage(0);
              }}
            />
          )}
        </div>
        {browseMode === "players" && (
          <small>
            Classical ratings ·{" "}
            <a href={index.ratingSource}>{index.ratingMonth}</a>
          </small>
        )}
        {catalogue === "pilot" && (
          <small>Collected broadcast games · not curated</small>
        )}
        {release?.cachedCatalogue && (
          <small role="status">Saved catalogue · latest unavailable</small>
        )}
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
                  setPlayerDateFilter(ALL_MASTER_DATES);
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
            {renderDateGroups(pagedGames)}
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

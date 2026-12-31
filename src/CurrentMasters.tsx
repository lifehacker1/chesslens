import { ListNumber } from "./ListNumber";
import { MasterProfileAchievements } from "./MasterProfileAchievements";
import { MasterProfileInsights } from "./MasterProfileInsightsPanel";
import { supportsProfileInsights } from "./masterProfileInsights";
import { GamePlayers } from "./GameWinner";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { parseGame } from "./game";
import { GameIcon } from "./GameIcon";
import { MasterGameReplay } from "./MasterGameReplay";
import {
  MasterPlayerDownload,
  PartitionPlayerDownload,
} from "./MasterPlayerDownload";
import { useHistoryBack } from "./appHistory";
import { ActionButton, ActionGroup, TabStrip } from "./uiPrimitives";
import {
  MasterDateFilter,
  MasterResultFilter,
  type MasterResultFilterValue,
} from "./MasterGameFilters";
import {
  ALL_MASTER_DATES,
  filterMasterDates,
  groupMasterDatePage,
  masterDateScopeLabel,
} from "./masterDateGroups";

import {
  loadMasterShard,
  listSavedMasterPlayers,
  type SavedMasterPlayer,
  type MasterCatalogue,
  type Player,
  type RecordedGame,
  type MasterRelease,
} from "./masterPack";

import { loadCatalogueRelease, type PartitionRelease } from "./masterCatalogue";
import { openPartitionDownloads } from "./masterPartitionDownloads";
import {
  searchPartitionGames,
  type MasterSearchCoverage,
} from "./masterPartitionSearch";

type PartitionSaved = {
  kind: "partitioned";
  release: PartitionRelease;
  player: Player;
  dateScope?: string;
  gameCount: number;
  savedAt: number;
};
type SavedEntry = (SavedMasterPlayer & { kind: "legacy" }) | PartitionSaved;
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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const formId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  if (pages <= 1) return null;
  const status = `Page ${page + 1} of ${pages} (${total} total)`;
  function close() {
    setEditing(false);
    toggle.current?.focus();
  }
  function changePage(next: number) {
    setEditing(false);
    onPage(next);
  }
  return (
    <ActionGroup
      className="catalogue-pagination"
      aria-label="Catalogue pagination"
    >
      <ActionButton
        aria-label="Previous"
        title="Previous page"
        disabled={page <= 0}
        onClick={() => changePage(page - 1)}
      >
        <GameIcon name="previous" />
      </ActionButton>
      <ActionButton
        ref={toggle}
        aria-label={`Jump to page: ${status}`}
        aria-expanded={editing}
        aria-controls={editing ? formId : undefined}
        onClick={() => {
          if (editing) close();
          else {
            setDraft(String(page + 1));
            setEditing(true);
          }
        }}
      >
        <span>{status}</span>
        <small>Jump to page</small>
      </ActionButton>
      <ActionButton
        aria-label="Next"
        title="Next page"
        disabled={page + 1 >= pages}
        onClick={() => changePage(page + 1)}
      >
        <GameIcon name="next" />
      </ActionButton>
      {editing && (
        <form
          id={formId}
          className="catalogue-page-jump"
          onSubmit={(event) => {
            event.preventDefault();
            const target = Number(draft);
            if (!Number.isSafeInteger(target) || target < 1 || target > pages)
              return;
            close();
            if (target !== page + 1) onPage(target - 1);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
        >
          <label>
            <span>Page number</span>
            <input
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={pages}
              step={1}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <ActionButton type="submit" variant="primary">
            Go
          </ActionButton>
        </form>
      )}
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
  const [catalogue, setCatalogue] = useState<MasterCatalogue | "downloads">(
    "starter",
  );
  const [release, setRelease] = useState<MasterRelease>();
  const [partition, setPartition] = useState<PartitionRelease>();
  const partitionIndex =
    partition &&
    (catalogue === "downloads"
      ? partition.savedVersion
      : partition.catalogue === catalogue)
      ? partition.directory
      : undefined;
  const index =
    release &&
    (catalogue === "downloads"
      ? release.savedVersion
      : release.catalogue === catalogue)
      ? release.index
      : undefined;
  const [saved, setSaved] = useState<{
    players: SavedEntry[];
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
  const [resultFilter, setResultFilter] =
    useState<MasterResultFilterValue>("all");
  const [dateFilter, setDateFilter] = useState(ALL_MASTER_DATES);
  const [playerDateFilter, setPlayerDateFilter] = useState(ALL_MASTER_DATES);
  const [savedDateScope, setSavedDateScope] = useState<string>();
  const [page, setPage] = useState(0);
  const [playerPage, setPlayerPage] = useState(0);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [partitionGroup, setPartitionGroup] = useState<{
    key: string;
    games: { id: string; date: string }[];
  }>();
  const [partitionPage, setPartitionPage] = useState<{
    key: string;
    games: RecordedGame[];
    total: number;
  }>();
  const [submittedSearch, setSubmittedSearch] = useState<string>();
  const [partitionSearch, setPartitionSearch] = useState<{
    key: string;
    games: RecordedGame[];
  }>();
  const [coverage, setCoverage] = useState<MasterSearchCoverage>();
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
        setPartition(undefined);
        setSaved(undefined);
        shardCache.current.clear();
      }
    }
  }
  useHistoryBack(active && (!!player || !!game), back, game ? 6 : 5);

  useEffect(() => {
    if (index || partitionIndex || !active || catalogue === "downloads") return;
    const controller = new AbortController();
    void loadCatalogueRelease(controller.signal, catalogue)
      .then((next) => {
        if (!controller.signal.aborted) {
          if (next.kind === "legacy") setRelease(next.release);
          else setPartition(next.release);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load current players.");
      });
    return () => controller.abort();
  }, [active, index, partitionIndex, retry, catalogue]);

  useEffect(() => {
    if (!active || catalogue !== "downloads" || player || game) return;
    const controller = new AbortController();
    setSaved(undefined);
    void Promise.all([
      listSavedMasterPlayers(controller.signal),
      openPartitionDownloads().then((downloads) =>
        downloads.list(controller.signal),
      ),
    ])
      .then(([legacy, modern]) => {
        if (!controller.signal.aborted) {
          const players: SavedEntry[] = [
            ...legacy.players.map((entry) => ({
              ...entry,
              kind: "legacy" as const,
            })),
            ...modern.players.map((entry) => ({
              ...entry,
              kind: "partitioned" as const,
              release: {
                ...entry.release,
                pointer: entry.pointer,
                cachedCatalogue: true,
                savedVersion: true,
              },
            })),
          ];
          players.sort(
            (a, b) =>
              b.savedAt - a.savedAt ||
              a.player.name.localeCompare(b.player.name),
          );
          setSaved({
            players,
            unavailable: legacy.unavailable + modern.unavailable,
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load downloaded players.");
      });
    return () => controller.abort();
  }, [active, catalogue, player, game, retry]);

  useEffect(() => {
    if (!active || !game || (!release && !partition)) return;
    if (partition) {
      const controller = new AbortController();
      void partition
        .loadGameScore(game, controller.signal)
        .then((pgn) => {
          if (!controller.signal.aborted)
            setReplay({ pgn, parsed: parseGame(pgn) });
        })
        .catch(() => {
          if (!controller.signal.aborted) setError("Could not load this game.");
        });
      return () => controller.abort();
    }
    if (!release) return;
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
  }, [active, game, release, partition, retry]);

  const normalizedQuery = searchText(query.trim());
  const filteredPlayers = useMemo(
    () =>
      (index?.players ?? partitionIndex?.players ?? []).filter((entry) =>
        searchText(
          `${displayName(entry.name)} ${entry.name} ${entry.country}`,
        ).includes(normalizedQuery),
      ),
    [index, partitionIndex, normalizedQuery],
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

  const globalScope = dateFilter === ALL_MASTER_DATES ? undefined : dateFilter;
  const profileScope =
    savedDateScope ??
    (playerDateFilter === ALL_MASTER_DATES ? undefined : playerDateFilter);
  const groupKey =
    partition && player ? partition.manifest.version + ":" + player.id : "";
  const pageScopeKey = partition
    ? [
        partition.manifest.version,
        player?.id ?? "all",
        player ? profileScope : globalScope,
      ].join(":")
    : "";
  const pageKey = partition
    ? pageScopeKey + ":" + (player ? playerPage : page)
    : "";
  const needsSearch = !!normalizedQuery || resultFilter !== "all";
  const searchKey = JSON.stringify([
    partition?.manifest.version,
    normalizedQuery,
    resultFilter,
    globalScope,
  ]);
  const matchedSearch =
    partitionSearch?.key === searchKey ? partitionSearch : undefined;
  const selectedPartitionPage =
    partitionPage?.key === pageKey ? partitionPage : undefined;
  // Keep the verified count (and focused pagination controls) while fetching a
  // different page of the exact same edition/player/date scope. Never retain
  // old rows or a count from a different scope.
  const scopedPartitionTotal =
    partition && partitionPage?.key.startsWith(pageScopeKey + ":")
      ? partitionPage.total
      : undefined;
  const selectedPartitionGroup =
    partitionGroup?.key === groupKey ? partitionGroup : undefined;

  useEffect(() => {
    if (!active || !partition || !player || game) return;
    const controller = new AbortController();
    void partition
      .loadPlayerGroup(player.id, controller.signal)
      .then((games) => {
        if (!controller.signal.aborted)
          setPartitionGroup({ key: groupKey, games });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load player dates.");
      });
    return () => controller.abort();
  }, [active, partition, player, game, groupKey, retry]);

  useEffect(() => {
    if (
      !active ||
      !partition ||
      game ||
      (!player && (browseMode !== "games" || needsSearch))
    )
      return;
    const controller = new AbortController();
    const task = player
      ? partition.loadPlayerPage(
          player.id,
          playerPage * PAGE_SIZE,
          PAGE_SIZE,
          controller.signal,
          profileScope,
        )
      : partition.loadCataloguePage(
          page * PAGE_SIZE,
          PAGE_SIZE,
          controller.signal,
          globalScope,
        );
    void task
      .then((result) => {
        if (!controller.signal.aborted)
          setPartitionPage({ key: pageKey, ...result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load these games.");
      });
    return () => controller.abort();
  }, [
    active,
    partition,
    player,
    game,
    browseMode,
    needsSearch,
    pageKey,
    playerPage,
    page,
    profileScope,
    globalScope,
    retry,
  ]);

  useEffect(() => {
    if (
      !active ||
      !partition ||
      game ||
      player ||
      browseMode !== "games" ||
      !needsSearch ||
      submittedSearch !== searchKey ||
      matchedSearch
    )
      return;
    const controller = new AbortController();
    setCoverage(undefined);
    void searchPartitionGames(
      partition,
      query,
      resultFilter,
      controller.signal,
      globalScope,
      (next) => {
        if (!controller.signal.aborted) setCoverage(next);
      },
    )
      .then((result) => {
        if (!controller.signal.aborted)
          setPartitionSearch({ key: searchKey, games: result.games });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Search incomplete. Retry to check the selected dates.");
      });
    return () => controller.abort();
  }, [
    active,
    partition,
    game,
    player,
    browseMode,
    needsSearch,
    submittedSearch,
    searchKey,
    matchedSearch,
    query,
    resultFilter,
    globalScope,
    retry,
  ]);

  function selectCatalogue(next: MasterCatalogue | "downloads") {
    if (next === catalogue) return;
    setCatalogue(next);
    setRelease(undefined);
    setPartition(undefined);
    setPartitionGroup(undefined);
    setPartitionPage(undefined);
    setPartitionSearch(undefined);
    setSubmittedSearch(undefined);
    setCoverage(undefined);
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
          {(player || game) && (
            <ActionButton onClick={back}>
              {game
                ? player
                  ? "Back to player"
                  : "Back to games"
                : catalogue === "downloads"
                  ? "Back to downloads"
                  : "Back to current players"}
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
            {saved.players.map((entry, i) => (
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
                  if (entry.kind === "legacy") {
                    setRelease(entry.release);
                    setPartition(undefined);
                  } else {
                    setPartition(entry.release);
                    setRelease(undefined);
                  }
                  setPlayerPage(0);
                  setSavedDateScope(entry.dateScope);
                  setPlayerDateFilter(entry.dateScope ?? ALL_MASTER_DATES);
                  setPlayer(entry.player);
                }}
              >
                <ListNumber position={i + 1} total={saved.players.length} />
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
  if (!index && !partitionIndex)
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

  function renderGameRow(entry: RecordedGame, position: number, total: number) {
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
        <ListNumber position={position} total={total} />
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

  function renderDateGroups(
    games: readonly RecordedGame[],
    pageIndex: number,
    total: number,
  ) {
    let offset = pageIndex * PAGE_SIZE;
    return groupMasterDatePage(games).map((group) => (
      <Fragment key={group.key}>
        <h3 className="master-date-heading" data-master-date-group={group.key}>
          {group.label}
        </h3>
        {group.games.map((game) => renderGameRow(game, ++offset, total))}
      </Fragment>
    ));
  }

  if (player) {
    const legacyPlayerGames = (index?.games ?? []).filter((entry) =>
      entry.players.includes(player.id),
    );
    const playerDates = partition
      ? (selectedPartitionGroup?.games ?? [])
      : legacyPlayerGames;
    const games = filterMasterDates(
      legacyPlayerGames,
      savedDateScope ?? playerDateFilter,
    );
    const downloadDateScope =
      catalogue === "downloads"
        ? savedDateScope
        : playerDateFilter === ALL_MASTER_DATES
          ? undefined
          : playerDateFilter;
    const pagedPlayerGames = partition
      ? (selectedPartitionPage?.games ?? [])
      : games.slice(playerPage * PAGE_SIZE, (playerPage + 1) * PAGE_SIZE);
    const playerTotal = partition
      ? (selectedPartitionPage?.total ?? 0)
      : games.length;
    const currentManifest = release?.manifest ?? partition?.manifest;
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
            Saved {currentManifest?.gameCount}-game catalogue ·{" "}
            {currentManifest?.version.slice(0, 8)}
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
        <MasterProfileAchievements key={player.id} playerId={player.id} />
        {partition && supportsProfileInsights(partition.manifest.version) && (
          <MasterProfileInsights
            key={partition.manifest.version + ":" + player.id}
            version={partition.manifest.version}
            roster={partition.directory.players}
            playerId={player.id}
            active={active}
          />
        )}
        {!savedDateScope && (!partition || selectedPartitionGroup) && (
          <MasterDateFilter
            games={playerDates}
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
        {active && partition && selectedPartitionPage && playerTotal > 0 && (
          <PartitionPlayerDownload
            key={
              partition.manifest.version +
              ":" +
              player.id +
              ":" +
              (downloadDateScope ?? "all")
            }
            release={partition}
            playerId={player.id}
            dateScope={downloadDateScope}
            onRemoved={() => setReplay(undefined)}
          />
        )}
        <div className="master-games-list">
          {partition && !selectedPartitionPage ? (
            <p role="status">Loading games…</p>
          ) : (
            <>
              {renderDateGroups(pagedPlayerGames, playerPage, playerTotal)}
              {!playerTotal && <p role="status">No games match this date.</p>}
            </>
          )}
        </div>
        <PaginationBar
          key={player.id + ":" + (profileScope ?? "all")}
          page={playerPage}
          total={partition ? (scopedPartitionTotal ?? 0) : playerTotal}
          onPage={setPlayerPage}
        />
      </section>
    );
  }

  const pagedPlayers = filteredPlayers.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE,
  );
  const pagedGames =
    partition && !needsSearch
      ? (selectedPartitionPage?.games ?? [])
      : (partition ? (matchedSearch?.games ?? []) : filteredAllGames).slice(
          page * PAGE_SIZE,
          (page + 1) * PAGE_SIZE,
        );
  const gamesTotal = partition
    ? needsSearch
      ? (matchedSearch?.games.length ?? 0)
      : (selectedPartitionPage?.total ?? 0)
    : filteredAllGames.length;
  const gamesLoaded =
    !partition || (needsSearch ? !!matchedSearch : !!selectedPartitionPage);
  const allDates =
    partitionIndex?.months.map((month) => ({
      id: month.month,
      date: month.month,
    })) ??
    index?.games ??
    [];

  return (
    <>
      {catalogueNav}
      <div className="master-archive-tools">
        <TabStrip
          label="Current masters view"
          active={browseMode}
          items={[
            {
              id: "players",
              label: `Players (${index?.players.length ?? partitionIndex?.playerCount})`,
            },
            {
              id: "games",
              label: `All games (${index?.games.length ?? partitionIndex?.gameCount})`,
            },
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
                : "Search / ECO"
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
          {browseMode === "games" && (
            <MasterDateFilter
              games={allDates}
              value={dateFilter}
              onChange={(next) => {
                setDateFilter(next);
                setPage(0);
              }}
            />
          )}
          {browseMode === "games" && (
            <MasterResultFilter
              value={resultFilter}
              onChange={(next) => {
                setResultFilter(next);
                setPage(0);
              }}
            />
          )}
        </div>
        {partition &&
          browseMode === "games" &&
          needsSearch &&
          !matchedSearch && (
            <ActionButton
              disabled={submittedSearch === searchKey}
              onClick={() => {
                setSubmittedSearch(searchKey);
                setPage(0);
              }}
            >
              Search selected dates
            </ActionButton>
          )}
        {browseMode === "players" && (
          <small>
            Classical ratings ·{" "}
            <a href={index?.ratingSource ?? partitionIndex?.ratingSource}>
              {index?.ratingMonth ?? partitionIndex?.ratingMonth}
            </a>
          </small>
        )}
        {catalogue === "pilot" && (
          <small>Collected broadcast games · not curated</small>
        )}
        {(release?.cachedCatalogue || partition?.cachedCatalogue) && (
          <small role="status">Saved catalogue · latest unavailable</small>
        )}
      </div>
      {browseMode === "players" ? (
        <>
          <div className="master-games-list">
            {pagedPlayers.map((entry, i) => (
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
                <ListNumber
                  position={page * PAGE_SIZE + i + 1}
                  total={filteredPlayers.length}
                />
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
            key={"players:" + normalizedQuery}
            page={page}
            total={filteredPlayers.length}
            onPage={setPage}
          />
        </>
      ) : (
        <>
          <div className="master-games-list">
            {gamesLoaded ? (
              <>
                {renderDateGroups(pagedGames, page, gamesTotal)}
                {!gamesTotal && (
                  <p role="status">No tournament games match your search.</p>
                )}
              </>
            ) : (
              <p role="status">
                {needsSearch
                  ? submittedSearch === searchKey
                    ? coverage
                      ? `Searching ${coverage.scanned}/${coverage.total} games…`
                      : "Preparing search…"
                    : "Search the selected dates to check matching games."
                  : "Loading games…"}
              </p>
            )}
          </div>
          <PaginationBar
            key={"games:" + searchKey}
            page={page}
            total={
              partition && !needsSearch
                ? (scopedPartitionTotal ?? 0)
                : gamesTotal
            }
            onPage={setPage}
          />
        </>
      )}
    </>
  );
}

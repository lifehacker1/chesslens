import { backupBlob } from "./backupSize";
import { ArchiveCalendar } from "./ArchiveCalendar";
import { ListNumber } from "./ListNumber";
import {
  ChesscomActivityCalendar,
  CachedChesscomActivityCalendar,
} from "./ChesscomActivityCalendar";
import { usePortraitPhone } from "./usePortraitPhone";
import { useChesscomDateBrowse } from "./useChesscomDateBrowse";
import {
  dateGroupLabel,
  gameDateGroup,
  gameLocalDay,
} from "./chesscomDateIndex";
import { GamePlayers } from "./GameWinner";
import {
  readRecentSession,
  recentGameIdentities,
  canAutoLoadRecentSession,
  beginRecentSession,
  saveRecentSession,
} from "./recentSession";
import {
  fetchRecentGames,
  readRecentPlayers,
  rememberPlayer,
} from "./recentGames";
import { saveFilteredGames } from "./filteredGames";
import { GameIcon } from "./GameIcon";
import { readPgnDraft, storePgnDraft, PGN_DRAFT_LIMIT } from "./pgnDraft";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { parseGame, demo } from "./game";
import {
  canonicalPgn,
  reviewPositionCount,
  getSavedGame,
  listSavedGames,
  deleteSavedGame,
  saveGame,
  replaceSavedGame,
  type ReviewSession,
  type SavedGame,
} from "./reviewStorage";
import { formatResult, formatTimeControl, type ChessComGame } from "./chesscom";
import {
  analyseCollection,
  collections,
  downloadCollection,
  downloadFile,
  newSession,
  removeCollection,
  type Collection,
} from "./archiveLibrary";
import { headers, useLibrary } from "./useLibrary";
import { isDraft, usePreference, readLegacyUsername } from "./preferences";
import type { AnalysisOptions } from "./engine";
import { DialogShell, TabStrip } from "./uiPrimitives";
import { libraryRows, playDetails, type LibraryRow } from "./gameLibrary";
import {
  deletePlaySession,
  getPlaySession,
  renamePlaySession,
  playBoard,
  savePlaySession,
  settlePlayTimeout,
  playPgn,
  type PlaySession,
} from "./playStorage";
import type { StagedSavedReader, StagedSavedPage } from "./stagedSavedReader";
import type { IndexPrototypeQuery } from "./libraryIndexPrototype";
import "./games.css";
const Dialog = DialogShell;
// Keep the portrait bookmark view through Review, then start fresh on reload.
let portraitSavedView = false;
// A calendar Review handoff is a same-page navigation, not a new search.
// If completed analysis removes the row from Pending, remember its immediate
// neighbours in the same filtered order. Never persist them as game identity.
type CalendarRowIdentity = { id: string; url: string };
let calendarReviewReturn:
  | (CalendarRowIdentity & {
      scope: string;
      top: number;
      neighbours: CalendarRowIdentity[];
    })
  | undefined;
const pageSize = 30;
const stageCancelled = Symbol("cancelled staged read");
const positionCounts = new Map<string, number>();
function gameStatus(session: ReviewSession) {
  const count = Object.keys(session.evaluations).length,
    total = positionCounts.get(session.pgn) ?? reviewPositionCount(session.pgn);
  if (positionCounts.size > 3000) positionCounts.clear();
  positionCounts.set(session.pgn, total);
  return count >= total
    ? "Analysed"
    : count
      ? "Partial · " + count + "/" + total
      : "Not analysed";
}
function SavedMarker() {
  return (
    <span className="saved-badge" role="img" aria-label="Saved" title="Saved">
      <GameIcon name="bookmark" />
    </span>
  );
}

export function GamesWorkspace({
  current,
  onOpen,
  onImport,
  options,
  running,
  onActivity,
  onPlay,
  onNewGame,
  onInvalidatePlay,
  stagedReader,
}: {
  /** No production caller supplies this dependency. */
  stagedReader?: StagedSavedReader;
  onPlay: (s: PlaySession) => void;
  onNewGame: () => void;
  onInvalidatePlay: (id: string) => void;
  current: ReviewSession;
  onOpen: (s: ReviewSession) => void;
  onImport: (pgn: string, source: "pgn" | "chesscom") => void;
  options: AnalysisOptions;
  running: boolean;
  onActivity?: (busy: boolean) => void;
}) {
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [section, setSection] = usePreference(
    "chesslens-games-section",
    "library",
    (v): v is string =>
      typeof v === "string" &&
      ["library", "chesscom", "imports", "downloads"].includes(v),
    setError,
  );
  const [stageFallback, setStageFallback] = useState(false);
  const isChessCom = section === "chesscom";
  const portrait = usePortraitPhone();
  const [savedPreference, savePreference] = usePreference(
    "chesslens-chesscom-saved-view",
    false,
    (value): value is boolean => typeof value === "boolean",
    setError,
  );
  const [savedOnly, updateSavedView] = useState(() =>
    portrait ? portraitSavedView : savedPreference,
  );
  function setSavedOnly(value: boolean) {
    portraitSavedView = value;
    updateSavedView(value);
    if (!portrait) savePreference(value);
  }
  const recentView = isChessCom && !savedOnly;
  const stageWanted =
    !!stagedReader &&
    !stageFallback &&
    (section === "imports" ||
      section === "library" ||
      (isChessCom && savedOnly));
  const library = useLibrary(!stageWanted);
  const scrollKeyPrefix =
    "chesslens-games-scroll-" +
    (isChessCom && savedOnly ? "chesscom-saved" : section);
  const savedSource =
    section === "chesscom"
      ? "Chess.com"
      : section === "imports"
        ? "PGN import"
        : "ChessLens";
  const [onlineReview, setOnlineReview] = usePreference(
    "chesslens-online-review",
    "all",
    isDraft,
    setError,
  );
  const [query, setQuery] = usePreference(
      "chesslens-library-query",
      "",
      isDraft,
      setError,
    ),
    [filter, setFilter] = usePreference(
      "chesslens-library-filter",
      "all",
      isDraft,
      setError,
    ),
    [sort, setSort] = usePreference(
      "chesslens-library-sort",
      "played",
      isDraft,
      setError,
    );
  const [collectionFilter, setCollectionFilter] = usePreference(
    "chesslens-library-collection",
    "all",
    isDraft,
    setError,
  );
  useEffect(() => {
    if (!["all", "analysed", "pending"].includes(filter)) {
      setCollectionFilter(filter);
      setFilter("all");
    }
  }, [filter]);
  const activeCollection = section === "chesscom" ? collectionFilter : "all";
  const [username, setUsername] = usePreference(
    "chesslens-games-username",
    readLegacyUsername(),
    isDraft,
    setError,
  );
  const [recentPlayers, setRecentPlayers] = useState(readRecentPlayers);
  const locatedCurrent = useRef(false);
  const [online, setOnline] = useState<ChessComGame[]>(
      () => readRecentSession(username)?.games || [],
    ),
    [profile, setProfile] = useState(
      () => readRecentSession(username)?.profile || "",
    ),
    [onlineBusy, setOnlineBusy] = useState(false),
    [onlineError, setOnlineError] = useState(
      () => readRecentSession(username)?.error || "",
    );
  const [onlineQuery, setOnlineQuery] = usePreference(
      "chesslens-online-query",
      "",
      isDraft,
      setError,
    ),
    [speed, setSpeed] = usePreference(
      "chesslens-online-speed",
      "all",
      isDraft,
      setError,
    ),
    [outcome, setOutcome] = usePreference(
      "chesslens-online-outcome",
      "all",
      isDraft,
      setError,
    );
  const archive = useChesscomDateBrowse(username, recentView, library.games);
  const monthMode = archive.mode === "month";
  const scrollKey =
    recentView && monthMode
      ? scrollKeyPrefix +
        "-archive-" +
        username.trim().toLowerCase() +
        "-" +
        (archive.year ? archive.selected || archive.year : "years")
      : scrollKeyPrefix;
  const calendarReturnScope =
    recentView && monthMode && archive.selected
      ? JSON.stringify([
          username.trim().toLowerCase(),
          archive.selected,
          archive.day,
          onlineQuery,
          speed,
          outcome,
          onlineReview,
        ])
      : "";
  const displayOnline = monthMode ? (archive.coverage?.games ?? []) : online;
  const displayProfile = monthMode
    ? archive.coverage
      ? username.trim().toLowerCase()
      : ""
    : profile;
  // Returning from an injected Saved list needs the complete original reader
  // before online review filters, saved badges, or calendar counts are shown.
  const onlineSavedReady =
    !stagedReader || (!library.loading && !library.error);
  const browseBusy =
    onlineBusy ||
    archive.busy ||
    (!!stagedReader && recentView && library.loading);
  const [groupMonths, setGroupMonths] = usePreference(
    "chesslens-chesscom-group-months",
    false,
    (v): v is boolean => typeof v === "boolean",
    setError,
  );
  const [page, setPage] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const [importOpen, setImportOpen] = useState(false),
    [draft, setDraft] = useState(readPgnDraft),
    [importError, setImportError] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [facets, setFacets] = usePreference<Record<string, string>>(
    "chesslens-game-facets",
    {},
    (v): v is Record<string, string> =>
      !!v &&
      typeof v === "object" &&
      Object.values(v).every((x) => typeof x === "string"),
    setError,
  );
  const currentId = useMemo(() => canonicalPgn(current.pgn), [current.pgn]);
  const [stageEpoch, setStageEpoch] = useState(0);
  const [stageResult, setStageResult] = useState<{
    key: string;
    reader: StagedSavedReader;
    view: StagedSavedPage;
    signal: AbortSignal;
  } | null>(null);
  const stageController = useRef<AbortController | null>(null);
  const stageOpenController = useRef<AbortController | null>(null);
  const lastStageSnapshot = useRef<StagedSavedPage["snapshot"] | null>(null);
  const stageChangedAt = useRef(0);
  const stageQuery = useMemo<IndexPrototypeQuery>(() => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const days =
      facets["Date played"] === "Today"
        ? 1
        : facets["Date played"] === "Last 7 days"
          ? 7
          : 30;
    midnight.setDate(midnight.getDate() - days + 1);
    return {
      source: savedSource,
      order:
        sort === "played" ? "played" : sort === "oldest" ? "oldest" : "recent",
      search: query,
      status: facets["Game status"],
      type: facets["Game type"],
      result: facets.Result,
      control: facets["Time control"],
      dateFrom: facets["Date played"] ? midnight.getTime() : undefined,
      review:
        filter === "analysed"
          ? "analysed"
          : filter === "pending"
            ? "pending"
            : "all",
      collection: activeCollection,
    };
  }, [savedSource, activeCollection, query, facets, sort, filter, stageEpoch]);
  const stageScopeKey = JSON.stringify([
    section,
    recentView,
    stageQuery,
    page,
    currentId,
  ]);
  const stageKey = JSON.stringify([stageQuery, page, currentId, stageEpoch]);
  // An explicit card action is scoped to the user's query/page/current Review,
  // not the incidental library revision refresh that repaints the same list.
  // Navigation and unmount still cancel the action.
  useLayoutEffect(() => {
    if (!stagedReader) return;
    const controller = new AbortController();
    stageOpenController.current = controller;
    return () => {
      controller.abort();
      if (stageOpenController.current === controller)
        stageOpenController.current = null;
    };
  }, [stagedReader, stageScopeKey]);
  function fallBackStage() {
    stageController.current?.abort();
    setStageFallback(true);
    setSelection([]);
    setSelecting(false);
  }
  useLayoutEffect(() => {
    if (!stageWanted || !stagedReader) {
      setStageResult(null);
      lastStageSnapshot.current = null;
      return;
    }
    const controller = new AbortController();
    stageController.current = controller;
    const expectedKey = stageKey;
    const timer = window.setTimeout(
      () => {
        const publish = (view: StagedSavedPage | null) => {
          if (controller.signal.aborted) return;
          if (!view) {
            fallBackStage();
            return;
          }
          const last = lastStageSnapshot.current;
          if (
            last &&
            (last.generation !== view.snapshot.generation ||
              last.token !== view.snapshot.token ||
              last.playDigest !== view.snapshot.playDigest)
          ) {
            // Compact IDs belong to the previously certified source snapshot.
            // Never retain a count/selection that may refer to removed games.
            setSelection([]);
            setSelecting(false);
          }
          lastStageSnapshot.current = view.snapshot;
          setStageResult({
            key: expectedKey,
            reader: stagedReader,
            view,
            signal: controller.signal,
          });
        };
        void stagedReader
          .read(stageQuery, page, currentId, controller.signal, publish)
          .then(publish)
          .catch(() => {
            if (!controller.signal.aborted) fallBackStage();
          });
      },
      Math.max(0, 300 - (Date.now() - stageChangedAt.current)),
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [stageWanted, stagedReader, stageKey]);
  useEffect(() => {
    if (!stageWanted) return;
    const refresh = () => {
      stageChangedAt.current = Date.now();
      stageController.current?.abort();
      setStageEpoch((n) => n + 1);
    };
    window.addEventListener("chesslens-library-changed", refresh);
    window.addEventListener("chesslens-play-updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("chesslens-library-changed", refresh);
      window.removeEventListener("chesslens-play-updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [stageWanted]);
  const stageView =
    stageWanted &&
    stageResult?.key === stageKey &&
    stageResult.reader === stagedReader &&
    !stageResult.signal.aborted
      ? stageResult.view
      : null;
  const savedLoading = stageWanted ? !stageView : library.loading;
  const countsPending = stageWanted && !stageView?.keys;
  const scrollLoading = stageWanted ? !stageResult : library.loading;
  async function stagedOpen(id: string, playActionId?: string) {
    if (!stageView || !stagedReader || !stageResult)
      throw Error("Saved games are refreshing. Try again.");
    const signal = stageOpenController.current?.signal;
    if (!signal || signal.aborted) throw stageCancelled;
    let result = await stagedReader
      .open(stageView, id, signal)
      .catch(() => null);
    if (signal.aborted) throw stageCancelled;
    if (
      !result &&
      stageResult.signal.aborted &&
      playActionId &&
      id === `play:${playActionId}`
    ) {
      // A same-scope Saved refresh can invalidate the joined snapshot without
      // changing the clicked Play identity. Resume / played-move Review
      // already use the latest validated Play primary record on the legacy
      // path. Reverify that exact ID in place; do not rescan the library or
      // apply this exception to Saved, Details, export or mutation actions.
      const play = await getPlaySession(playActionId).catch(() => null);
      if (play?.id === playActionId) result = { play };
    }
    if (signal.aborted) throw stageCancelled;
    if (!result) {
      fallBackStage();
      throw Error("Saved games changed. Please try again.");
    }
    return result;
  }
  async function stagedExport() {
    if (!stageView?.keys || !stagedReader || !stageResult)
      throw Error("Saved games are refreshing. Try again.");
    const blob = await stagedReader
      .export(stageView, selecting ? selection : null, stageResult.signal)
      .catch(() => null);
    if (stageResult.signal.aborted) throw stageCancelled;
    if (!blob) {
      fallBackStage();
      throw Error("Saved games changed. Please try again.");
    }
    downloadFile("chesslens-library.pgn", blob, "application/x-chess-pgn");
  }
  const [details, setDetails] = useState<LibraryRow | null>(null);
  const [deleting, setDeleting] = useState<LibraryRow | null>(null);
  const [clockTick, setClockTick] = useState(0);
  useEffect(() => {
    const now = Date.now();
    const expiries = library.played.flatMap((p) => {
      if (p.status !== "in-progress" || !p.clock || p.clock.startedAt === null)
        return [];
      const deadline =
        p.clock.startedAt + p.clock.remaining[playBoard(p).turn()];
      return deadline > now ? [deadline] : [];
    });
    if (!expiries.length) return;
    const timer = window.setTimeout(
      () => setClockTick((n) => n + 1),
      Math.min(...expiries) - now + 1,
    );
    return () => clearTimeout(timer);
  }, [library.played, clockTick]);
  const allRows = useMemo(
    () =>
      recentView
        ? []
        : libraryRows(library.games, library.played).filter(
            (row) => row.source === savedSource,
          ),
    [library.games, library.played, clockTick, savedSource, recentView],
  );
  const selectedGames = allRows.filter((g) => selection.includes(g.id));
  const mutationTarget = (row: LibraryRow) =>
    stageFallback
      ? library.loading || library.error
        ? undefined
        : allRows.find((r) => r.id === row.id)
      : row;

  const controls = stageWanted
    ? [...(stageView?.controls ?? [])]
    : [...new Set(allRows.map((r) => r.control))].sort();
  const choices: Record<string, string[]> = {
    "Game status": ["In progress", "Completed", "Unknown"],
    "Game type": ["Standard", "Position practice"],
    Result: ["1-0", "0-1", "1/2-1/2", "*"],
    "Date played": ["Today", "Last 7 days", "Last 30 days"],
    "Time control": controls,
  };
  function applyFacet(key: string, value: string) {
    const next = { ...facets };
    if (value) next[key] = value;
    else delete next[key];
    setFacets(next);
  }
  function changeDraft(value: string) {
    setDraft(value);
    try {
      storePgnDraft(value);
      setImportError("");
    } catch (e) {
      setImportError(
        e instanceof Error
          ? e.message
          : "Draft could not be saved. Keep a copy before reloading.",
      );
    }
  }
  const [rename, setRename] = useState<LibraryRow | null>(null),
    [name, setName] = useState(""),
    [undo, setUndo] = useState<SavedGame | null>(null);
  const [downloads, setDownloads] = useState<Collection[]>([]),
    [job, setJob] = useState(""),
    [progress, setProgress] = useState(""),
    [remove, setRemove] = useState<Collection | null>(null),
    [busy, setBusy] = useState(false);
  const onlineController = useRef<AbortController | null>(null);
  const abort = useRef<AbortController | null>(null),
    alive = useRef(true),
    request = useRef(0);
  useEffect(() => {
    alive.current = true;
    void collections()
      .then(setDownloads)
      .catch(() => setError("Download records could not be loaded."));
    return () => {
      alive.current = false;
      abort.current?.abort();
      onlineController.current?.abort();
      request.current++;
    };
  }, []);
  useEffect(() => {
    onActivity?.(!!job || browseBusy);
    return () => onActivity?.(false);
  }, [job, browseBusy, onActivity]);
  useLayoutEffect(() => {
    if (scrollLoading) return;
    const key = scrollKey;
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() =>
      window.scrollTo({
        top: (() => {
          try {
            return Number(sessionStorage.getItem(key) || 0);
          } catch {
            return 0;
          }
        })(),
        behavior: "instant",
      }),
    );
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          sessionStorage.setItem(key, String(scrollY));
        } catch {}
      }, 150);
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("scroll", save);
    };
  }, [scrollKey, scrollLoading]);
  const lastCriteria = useRef("");
  useEffect(() => {
    const criteria = JSON.stringify([
      query,
      facets,
      filter,
      collectionFilter,
      sort,
      onlineQuery,
      speed,
      outcome,
      onlineReview,
      displayProfile,
      archive.mode,
      archive.selected,
      archive.day,
      groupMonths,
      recentView,
      section,
    ]);
    if (lastCriteria.current && lastCriteria.current !== criteria) setPage(0);
    lastCriteria.current = criteria;
  }, [
    query,
    facets,
    filter,
    collectionFilter,
    sort,
    onlineQuery,
    speed,
    outcome,
    onlineReview,
    displayProfile,
    archive.mode,
    archive.selected,
    archive.day,
    groupMonths,
    recentView,
    section,
  ]);
  async function action(work: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError("");
    try {
      await work();
      setNotice(message);
    } catch (e) {
      if (e !== stageCancelled)
        setError(
          e instanceof Error ? e.message : "Could not save this change.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  const currentSaved = stageWanted
      ? !!stageView?.currentSaved
      : library.games.find((g) => g.id === currentId),
    currentHeaders = headers(current.pgn);
  const rows = useMemo(() => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const days =
      facets["Date played"] === "Today"
        ? 1
        : facets["Date played"] === "Last 7 days"
          ? 7
          : 30;
    midnight.setDate(midnight.getDate() - days + 1);
    return allRows
      .map((r) => ({
        ...r,
        review: r.saved ? gameStatus(r.saved.session) : "Not analysed",
      }))
      .filter(
        (r) =>
          [r.players, r.title, r.h.ECO, r.h.Event, r.play?.options.engine.name]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase()) &&
          (!facets["Game status"] || facets["Game status"] === r.status) &&
          (!facets["Game type"] || facets["Game type"] === r.type) &&
          (!facets.Result || facets.Result === r.result) &&
          (!facets["Date played"] || r.date >= midnight.getTime()) &&
          (!facets["Time control"] || facets["Time control"] === r.control) &&
          (filter === "all" ||
            (r.review === "Analysed") === (filter === "analysed")) &&
          (activeCollection === "all" ||
            r.saved?.collections?.includes(activeCollection)),
      )
      .sort((a, b) => {
        const recent = (r: LibraryRow) => r.saved?.session.updatedAt || r.date;
        return sort === "played"
          ? b.date - a.date || recent(b) - recent(a)
          : sort === "oldest"
            ? recent(a) - recent(b)
            : recent(b) - recent(a);
      });
  }, [allRows, query, facets, filter, activeCollection, sort]);
  const reviewed = stageWanted
    ? (stageView?.reviewed ?? 0)
    : allRows.filter(
        (r) => r.saved && gameStatus(r.saved.session) === "Analysed",
      ).length;
  const sourceTotal = stageWanted ? (stageView?.total ?? 0) : allRows.length;
  const matchingTotal = stageWanted
    ? (stageView?.keys?.length ?? 0)
    : rows.length;
  const selectedCount = stageWanted ? selection.length : selectedGames.length;
  const onlineIds = useMemo(
    () => recentGameIdentities(displayOnline),
    [displayOnline],
  );
  const savedById = useMemo(
    () => new Map(library.games.map((game) => [game.id, game])),
    [library.games],
  );
  function onlineAnalysed(g: ChessComGame) {
    const saved = savedById.get(onlineIds.get(g.url) || "");
    return !!saved && gameStatus(saved.session) === "Analysed";
  }
  const onlineHeaders = useMemo(
    () => new Map(displayOnline.map((g) => [g, headers(g.pgn)])),
    [displayOnline],
  );
  const baseVisibleOnline = (onlineSavedReady ? displayOnline : [])
    .filter(
      (g) =>
        (onlineReview === "all" ||
          onlineAnalysed(g) === (onlineReview === "analysed")) &&
        (speed === "all" || g.time_class === speed) &&
        (outcome === "all" ||
          formatResult(g, displayProfile, onlineHeaders.get(g)).outcome ===
            outcome) &&
        (!onlineQuery ||
          [
            g.white?.username || onlineHeaders.get(g)?.White,
            g.black?.username || onlineHeaders.get(g)?.Black,
            g.eco,
            onlineHeaders.get(g)?.ECO,
          ]
            .join(" ")
            .toLowerCase()
            .includes(onlineQuery.toLowerCase())),
    )
    .sort((a, b) => {
      const ad = gameLocalDay(a),
        bd = gameLocalDay(b);
      if (ad && bd)
        return b.end_time - a.end_time || a.url.localeCompare(b.url);
      if (ad) return -1;
      if (bd) return 1;
      return a.url.localeCompare(b.url);
    });
  const visibleOnline =
    monthMode && archive.day
      ? baseVisibleOnline.filter((game) => gameLocalDay(game) === archive.day)
      : baseVisibleOnline;

  const searching =
    !portrait || searchOpen || !!(recentView ? onlineQuery : query);
  const total = recentView ? visibleOnline.length : matchingTotal;
  const activePage = Math.min(
    page,
    Math.max(0, Math.ceil(total / pageSize) - 1),
  );
  const pageStart = activePage * pageSize;
  const stageLocating = !!(
    stageWanted &&
    stageView &&
    !countsPending &&
    !locatedCurrent.current &&
    stageView.currentIndex >= 0 &&
    Math.floor(stageView.currentIndex / pageSize) !== activePage
  );
  const cards = stageLocating
    ? []
    : stageWanted
      ? (stageView?.rows ?? []).map((r) => ({
          ...r,
          legacy: undefined as LibraryRow | undefined,
        }))
      : rows.slice(pageStart, pageStart + pageSize).map((r) => ({
          id: r.id,
          title: r.title,
          players: r.players,
          white: r.h.White || "White",
          black: r.h.Black || "Black",
          status: r.status,
          result: r.result,
          dateLabel: r.dateLabel,
          control: r.control,
          analysed: r.review === "Analysed",
          current: r.saved?.id === currentId,
          saved: !!r.saved,
          playId: r.play?.id,
          hasMoves: !!r.play?.moves.length,
          legacy: r as LibraryRow | undefined,
        }));
  function changePage(next: number) {
    locatedCurrent.current = true;
    setPage(next);
    listRef.current?.scrollIntoView({ block: "start" });
  }
  const pagination = !stageLocating && total > pageSize && (
    <nav className="games-pagination" aria-label="Games pagination">
      <button
        type="button"
        aria-label="Previous page"
        disabled={activePage === 0}
        onClick={() => changePage(activePage - 1)}
      >
        <GameIcon name="previous" />
      </button>
      <span aria-live="polite">
        {pageStart + 1}–{Math.min(pageStart + pageSize, total)} of {total}
      </span>
      <button
        type="button"
        aria-label="Next page"
        disabled={pageStart + pageSize >= total}
        onClick={() => changePage(activePage + 1)}
      >
        <GameIcon name="next" />
      </button>
    </nav>
  );
  function changeUsername(value: string) {
    onlineController.current?.abort();
    request.current++;
    setOnlineBusy(false);
    archive.reset();
    setUsername(value);
    setProfile("");
    setOnline([]);
    setOnlineQuery("");
    setSpeed("all");
    setOutcome("all");
    setOnlineError("");
  }
  async function fetchGames(refresh = false) {
    if (job || onlineBusy) return;
    const id = ++request.current;
    const controller = new AbortController();
    onlineController.current?.abort();
    onlineController.current = controller;
    setOnlineBusy(true);
    setOnlineError("");
    const user = username.trim().toLowerCase();
    const previous = readRecentSession(user);
    beginRecentSession(user);
    try {
      if (!user) throw new Error("Enter a Chess.com username.");
      const games = await fetchRecentGames(user, refresh, controller.signal);
      if (id !== request.current) return;
      saveRecentSession(user, {
        games,
        profile: user,
        error: games.length ? "" : "No archived standard games found.",
      });
      setOnline(games);
      setProfile(user);
      try {
        localStorage.setItem("chesslens_cc_user", user);
        setRecentPlayers(rememberPlayer(user));
      } catch {
        setError("Player history could not be saved on this device.");
      }
      if (!games.length) setOnlineError("No archived standard games found.");
    } catch (e) {
      saveRecentSession(user, {
        games: previous?.games || [],
        profile: previous?.profile || "",
        error: controller.signal.aborted
          ? "Loading stopped. Use Load games to try again."
          : e instanceof Error
            ? e.message
            : "Could not fetch games.",
      });
      if (id === request.current)
        setOnlineError(
          e instanceof Error ? e.message : "Could not fetch games.",
        );
    } finally {
      if (id === request.current) setOnlineBusy(false);
    }
  }
  useEffect(() => {
    if (section === "downloads") {
      setSection("chesscom");
      setSavedOnly(true);
    }
    if (!recentView || !username || monthMode) return;
    const saved = readRecentSession(username);
    if (saved) {
      setOnline(saved.games);
      setProfile(saved.profile);
      setOnlineError(saved.error);
    } else if (canAutoLoadRecentSession(username)) {
      const timer = window.setTimeout(() => void fetchGames(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [section, recentView, monthMode]);
  useEffect(() => {
    locatedCurrent.current = false;
  }, [section, recentView, currentId]);
  useEffect(() => {
    if (savedLoading || countsPending || browseBusy || locatedCurrent.current)
      return;
    const anchor =
      calendarReturnScope &&
      calendarReviewReturn?.scope === calendarReturnScope &&
      calendarReviewReturn.id === currentId
        ? calendarReviewReturn
        : undefined;
    const findCalendarRow = (identity: CalendarRowIdentity) =>
      visibleOnline.findIndex(
        (g) => g.url === identity.url && onlineIds.get(g.url) === identity.id,
      );
    const anchoredIndex = anchor ? findCalendarRow(anchor) : -1;
    const reviewed = anchor ? savedById.get(anchor.id) : undefined;
    // A verified completed review is deliberately excluded from Pending.
    // Prefer the next surviving row (the same result slot), then the previous
    // one if the reviewed row was last. Scope and exact identity still gate
    // the fallback, so another account/filter/current game cannot reuse it.
    const survivorIndex =
      anchor &&
      anchoredIndex < 0 &&
      onlineReview === "pending" &&
      reviewed &&
      gameStatus(reviewed.session) === "Analysed"
        ? (anchor.neighbours.map(findCalendarRow).find((i) => i >= 0) ?? -1)
        : -1;
    const restoringIndex = anchoredIndex >= 0 ? anchoredIndex : survivorIndex;
    const index =
      restoringIndex >= 0
        ? restoringIndex
        : recentView
          ? visibleOnline.findIndex((g) => onlineIds.get(g.url) === currentId)
          : stageWanted
            ? (stageView?.currentIndex ?? -1)
            : rows.findIndex((r) => r.saved?.id === currentId);
    // Other scope/filter changes retain the normal current-game locator.
    if (restoringIndex < 0) calendarReviewReturn = undefined;
    if (index < 0) return;
    const currentPage = Math.floor(index / pageSize);
    if (currentPage !== activePage) {
      setPage(currentPage);
      return;
    }
    const frame = requestAnimationFrame(() => {
      const card =
        anchor && restoringIndex >= 0
          ? listRef.current?.querySelectorAll<HTMLElement>(".cc-game-card")[
              index - pageStart
            ]
          : document.querySelector<HTMLElement>(".game-row.is-current");
      if (card) {
        if (anchor && restoringIndex >= 0) {
          window.scrollBy({
            top: card.getBoundingClientRect().top - anchor.top,
            behavior: "instant",
          });
          calendarReviewReturn = undefined;
        } else card.scrollIntoView({ block: "center", behavior: "instant" });
        locatedCurrent.current = true;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [
    section,
    savedLoading,
    countsPending,
    browseBusy,
    rows,
    stageView,
    stageWanted,
    visibleOnline,
    onlineIds,
    savedById,
    onlineReview,
    currentId,
    recentView,
    activePage,
    pageStart,
    calendarReturnScope,
  ]);
  async function filteredAction(analyseGames: boolean) {
    if (job || browseBusy) return;
    const controller = new AbortController();
    abort.current = controller;
    setJob("filtered");
    setNotice("");
    setProgress(
      analyseGames ? "Preparing analysis..." : "Saving filtered games...",
    );
    setError("");
    try {
      await saveFilteredGames(
        [...visibleOnline],
        options,
        analyseGames,
        controller.signal,
        (text) => {
          if (alive.current) setProgress(text);
        },
      );
      setNotice(
        analyseGames
          ? "Filtered Chess.com games analysed and saved."
          : "Filtered Chess.com games saved.",
      );
    } catch (e) {
      if (alive.current)
        setError(
          controller.signal.aborted
            ? "Stopped. Completed analysis is saved."
            : e instanceof Error
              ? e.message
              : "Could not save games.",
        );
    } finally {
      if (alive.current) setJob("");
      abort.current = null;
    }
  }
  async function runJob(kind: "download" | "analyse", collection?: Collection) {
    if (job || browseBusy) return;
    const controller = new AbortController();
    abort.current = controller;
    setJob(kind);
    setError("");
    setProgress(
      kind === "download" ? "Fetching archive list…" : "Preparing analysis…",
    );
    let failed = false;
    try {
      if (kind === "download")
        await downloadCollection(
          collection?.username || username,
          options,
          controller.signal,
          (c) => {
            if (alive.current) {
              setProgress(
                c.finished.length +
                  "/" +
                  c.archives.length +
                  " months downloaded",
              );
              setDownloads((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
            }
          },
        );
      else if (collection)
        await analyseCollection(collection, options, controller.signal, (m) => {
          if (alive.current) setProgress(m);
        });
    } catch (e) {
      failed = true;
      if (alive.current)
        setError(
          e instanceof Error ? e.message : "Job failed. Progress is saved.",
        );
    } finally {
      if (alive.current) {
        try {
          setDownloads(await collections());
        } catch {
          failed = true;
          setError("Could not refresh download records. Retry from Chess.com.");
        }
        setJob("");
        setProgress(
          controller.signal.aborted
            ? "Paused. Resume when ready."
            : failed
              ? "Job could not finish. Saved progress is kept."
              : "Job finished.",
        );
      }
      abort.current = null;
    }
  }
  async function importPgn(text: string) {
    try {
      parseGame(text);
      await saveGame({ ...newSession(text, options), source: "pgn" });
      changeDraft("");
      setImportError("");
      setImportOpen(false);
      setSection("imports");
      onImport(text, "pgn");
    } catch (e) {
      setImportError(e instanceof Error ? e.message : "Invalid PGN.");
    }
  }
  async function exportCollection(c: Collection, backup = false) {
    if (backup) setNotice("");
    // A collection export is an explicit legacy full-payload operation,
    // independent of the list's filtered source and compact keys.
    const games = (stageWanted ? await listSavedGames() : library.games).filter(
      (g) => g.collections?.includes(c.id),
    );
    downloadFile(
      c.username + (backup ? "-backup.json" : "-games.pgn"),
      backup
        ? backupBlob(
            JSON.stringify({ version: 1, collection: c, games }, null, 2),
          )
        : games.map((g) => g.session.pgn).join("\n\n"),
      backup ? "application/json" : "application/x-chess-pgn",
    );
  }
  useEffect(() => {
    setRowMenu(null);
    setListOpen(false);
  }, [portrait]);
  const onlineCommands = (
    <>
      {visibleOnline.length > 0 && (
        <>
          <button
            aria-label="Download filtered games"
            title="Save matching Chess.com games"
            disabled={busy || !!job || browseBusy || !visibleOnline.length}
            onClick={() => void filteredAction(false)}
          >
            <GameIcon name="save" /> Download {visibleOnline.length} matching
            games
          </button>
          <button
            aria-label="Export filtered games PGN"
            title="Export matching games as PGN"
            disabled={browseBusy || !visibleOnline.length}
            onClick={() =>
              downloadFile(
                displayProfile + "-filtered.pgn",
                visibleOnline.map((g) => g.pgn).join("\n\n"),
                "application/x-chess-pgn",
              )
            }
          >
            <GameIcon name="export" /> Export matching PGN
          </button>
          <button
            aria-label="Analyse filtered games"
            title="Analyse and automatically save matching games"
            disabled={running || !!job || browseBusy || !visibleOnline.length}
            onClick={() => void filteredAction(true)}
          >
            <GameIcon name="analyse" />
            Analyse and save {visibleOnline.length} matching games
          </button>
        </>
      )}
    </>
  );
  const savedCommands = countsPending ? (
    portrait ? (
      <p role="status">Loading game counts…</p>
    ) : null
  ) : (
    <>
      {(matchingTotal > 0 || selecting) && (
        <button
          aria-pressed={selecting}
          onClick={() => {
            setSelecting(!selecting);
            setSelection([]);
          }}
        >
          {selecting ? "Done selecting" : "Select games"}
        </button>
      )}
      {(selecting ? selectedCount > 0 : matchingTotal > 0) && (
        <button
          aria-label={selecting ? "Export selected PGN" : "Export filtered PGN"}
          title={
            selecting
              ? "Export selected games as PGN"
              : "Export matching games as PGN"
          }
          disabled={stageWanted && savedLoading}
          onClick={() =>
            stageWanted
              ? void action(stagedExport, "")
              : downloadFile(
                  "chesslens-library.pgn",
                  (selecting ? selectedGames : rows)
                    .map((g) => g.pgn)
                    .join("\n\n"),
                  "application/x-chess-pgn",
                )
          }
        >
          <GameIcon name="export" /> Export
        </button>
      )}
    </>
  );
  function changeScope(value: "month" | "recent") {
    if (job) return;
    onlineController.current?.abort();
    request.current++;
    setOnlineBusy(false);
    setPage(0);
    setSelecting(false);
    setSelection([]);
    setSearchOpen(false);
    locatedCurrent.current = false;
    setSavedOnly(false);
    archive.switchMode(value);
    if (value === "month" && !username.trim())
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLInputElement>('[aria-label="Chess.com username"]')
          ?.focus(),
      );
  }
  const savedToggle = isChessCom && (
    <button
      type="button"
      aria-label="Saved games and downloads"
      title={savedOnly ? "Show recent games" : "Saved games and downloads"}
      aria-pressed={savedOnly}
      disabled={!!job}
      onClick={() => {
        if (portrait) archive.switchMode("recent");
        setSavedOnly(!savedOnly);
        setSearchOpen(false);
        // A fresh portrait session starts on Recent. Reopening Saved must
        // recover its persisted collection just like its review-status filter.
        if (!portrait) setCollectionFilter("all");
        setSelecting(false);
        setSelection([]);
        setNotice("");
      }}
    >
      <GameIcon name="bookmark" />
    </button>
  );
  return (
    <div className="games-workspace">
      <div className="games-heading">
        <h1>Games</h1>
        {!portrait && savedToggle}
        {portrait && (
          <div className="games-tools">
            {isChessCom && (
              <button
                type="button"
                aria-label="Activity calendar"
                title="Activity calendar"
                aria-pressed={recentView && monthMode}
                disabled={!!job}
                onClick={() =>
                  changeScope(recentView && monthMode ? "recent" : "month")
                }
              >
                <GameIcon name="calendar" />
              </button>
            )}
            {savedToggle}
            <button
              aria-label="Search"
              aria-expanded={searching}
              title="Search"
              onClick={() => {
                if (searching) recentView ? setOnlineQuery("") : setQuery("");
                setSearchOpen(!searching);
              }}
            >
              <GameIcon name="search" />
            </button>
            <button
              aria-label="Filters"
              title="Filters"
              onClick={() => setFiltersOpen(true)}
            >
              <GameIcon name="filter" />
            </button>
            {(total > 0 || selecting) && (
              <button
                title="List actions"
                aria-label="List actions"
                onClick={() => setListOpen(true)}
              >
                <GameIcon name="more" />
              </button>
            )}
          </div>
        )}
        {listOpen && (
          <Dialog title="List actions" onClose={() => setListOpen(false)}>
            {recentView && (running || job || browseBusy) && (
              <p className="muted">
                Wait for the current job to finish before starting batch
                analysis.
              </p>
            )}
            <div
              className="list-commands"
              onClick={(e) => {
                if ((e.target as Element).closest("button")) setListOpen(false);
              }}
            >
              {recentView ? onlineCommands : savedCommands}
            </div>
          </Dialog>
        )}
      </div>
      <TabStrip
        className="games-tabs"
        label="Games sections"
        active={section}
        items={[
          { id: "library", label: "ChessLens" },
          { id: "chesscom", label: "Chess.com" },
          { id: "imports", label: "PGN imports" },
        ]}
        onSelect={(id) => {
          setSearchOpen(false);
          setSection(id);
          setCollectionFilter("all");
          setSelecting(false);
          setSelection([]);
          setNotice("");
        }}
      />
      {(error || library.error) && (
        <p role="alert">
          {error || library.error}{" "}
          <button
            onClick={() =>
              window.dispatchEvent(new Event("chesslens-library-changed"))
            }
          >
            Retry saved games
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!recentView && (
        <section aria-label="Saved games">
          <div
            className="games-heading"
            role="group"
            aria-label="Saved game analysis progress"
          >
            {section === "library" && (
              <button className={portrait ? "primary" : ""} onClick={onNewGame}>
                New game
              </button>
            )}
            <span>
              {!countsPending && (!portrait || sourceTotal > 0) && (
                <>
                  {reviewed} of {sourceTotal} fully analysed
                  {portrait &&
                    " · " + Math.round((100 * reviewed) / sourceTotal) + "%"}
                </>
              )}
            </span>
            <button
              className={section === "imports" || !portrait ? "primary" : ""}
              onClick={() => {
                setImportError("");
                setImportOpen(true);
              }}
            >
              <GameIcon name="save" /> Import PGN
            </button>
          </div>
          <div className="games-toolbar">
            {searching && (
              <input
                autoFocus={searchOpen}
                aria-label="Search saved games"
                placeholder="Search players, engines, games…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
            {!portrait && (
              <button onClick={() => setFiltersOpen(true)}>Filters</button>
            )}
            {filtersOpen && (
              <Dialog title="Filters" onClose={() => setFiltersOpen(false)}>
                <div className="library-filter-fields">
                  {Object.entries(choices).map(([label, values]) => (
                    <label key={label}>
                      {label}
                      <select
                        value={facets[label] || ""}
                        onChange={(e) => applyFacet(label, e.target.value)}
                      >
                        <option value="">All</option>
                        {values.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <label>
                    Review status
                    <select
                      aria-label="Review status"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                    >
                      <option value="all">All games</option>
                      <option value="analysed">Analysed</option>
                      <option value="pending">Pending</option>
                    </select>
                  </label>
                  {section === "chesscom" && downloads.length > 0 && (
                    <label>
                      Collection
                      <select
                        aria-label="ChessLens collection"
                        value={collectionFilter}
                        onChange={(e) => setCollectionFilter(e.target.value)}
                      >
                        <option value="all">All collections</option>
                        {downloads.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.username}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    Sort
                    <select
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="recent">Recently reviewed</option>
                      <option value="played">Date played</option>
                      <option value="oldest">Oldest review</option>
                    </select>
                  </label>
                </div>
                <div className="library-filter-footer">
                  <p role="status">
                    {countsPending ? (
                      "Loading game counts…"
                    ) : (
                      <>
                        {matchingTotal} matching{" "}
                        {matchingTotal === 1 ? "game" : "games"}
                      </>
                    )}
                  </p>
                  <button
                    className="primary"
                    onClick={() => setFiltersOpen(false)}
                  >
                    Show games
                  </button>
                </div>
              </Dialog>
            )}
          </div>
          {(Object.keys(choices).some((key) => !!facets[key]) ||
            query ||
            filter !== "all" ||
            activeCollection !== "all" ||
            sort !== "played") && (
            <div className="library-filter-summary">
              {Object.entries(facets)
                .filter(([key]) => key in choices)
                .map(([k, v]) => (
                  <button key={k} onClick={() => applyFacet(k, "")}>
                    {v} ×
                  </button>
                ))}
              {query && <button onClick={() => setQuery("")}>{query} ×</button>}
              {filter !== "all" && (
                <button onClick={() => setFilter("all")}>
                  {filter === "pending" ? "Pending" : "Analysed"} ×
                </button>
              )}
              {activeCollection !== "all" && (
                <button onClick={() => setCollectionFilter("all")}>
                  {downloads.find((c) => c.id === collectionFilter)?.username ||
                    collectionFilter}{" "}
                  ×
                </button>
              )}
              {sort !== "played" && (
                <button onClick={() => setSort("played")}>
                  {sort === "recent" ? "Recently reviewed" : "Oldest review"} ×
                </button>
              )}
              <button
                onClick={() => {
                  setFacets({});
                  setQuery("");
                  setFilter("all");
                  setCollectionFilter("all");
                  setSort("played");
                }}
              >
                Clear all
              </button>
            </div>
          )}
          <div className="library-result-actions">
            {!portrait && savedCommands}{" "}
            <p
              className="muted"
              role="status"
              hidden={
                portrait &&
                !savedLoading &&
                !stageLocating &&
                !countsPending &&
                matchingTotal === sourceTotal
              }
            >
              {savedLoading || stageLocating
                ? "Loading games…"
                : countsPending
                  ? "Loading game counts…"
                  : `${matchingTotal} of ${sourceTotal} games`}
            </p>{" "}
          </div>
          {!savedLoading && !countsPending && !matchingTotal && (
            <p>{sourceTotal ? "No matches." : "No saved games yet."}</p>
          )}
          {selecting && !countsPending && (
            <div className="library-selection" aria-label="Game selection">
              <span>{selectedCount} selected</span>
              <button
                disabled={!matchingTotal || savedLoading}
                onClick={() =>
                  setSelection((prev) => [
                    ...new Set([
                      ...prev,
                      ...(stageWanted
                        ? (stageView?.keys ?? [])
                        : rows.map((g) => g.id)),
                    ]),
                  ])
                }
              >
                Select all matching ({matchingTotal})
              </button>

              {selectedCount > 0 && (
                <button onClick={() => setSelection([])}>
                  Clear selection
                </button>
              )}
            </div>
          )}
          <div className="games-list" ref={listRef}>
            {cards.map((r, i) => (
              <Fragment key={r.id}>
                {portrait &&
                  sort === "played" &&
                  (i === 0 || cards[i - 1]?.dateLabel !== r.dateLabel) && (
                    <h3 className="games-day">{r.dateLabel}</h3>
                  )}
                <article
                  className={
                    "game-row saved-game-card" +
                    (r.current ? " is-current" : "")
                  }
                  aria-current={r.current ? "true" : undefined}
                  key={r.id}
                  aria-label={r.title}
                  data-game-id={r.id}
                >
                  <ListNumber
                    position={pageStart + i + 1}
                    total={countsPending ? undefined : total}
                  />
                  <div className="game-row-info">
                    {selecting && !countsPending && (
                      <label className="game-select">
                        <input
                          type="checkbox"
                          aria-label={"Select " + r.title}
                          checked={selection.includes(r.id)}
                          onChange={(e) =>
                            setSelection((prev) =>
                              e.target.checked
                                ? [...prev, r.id]
                                : prev.filter((id) => id !== r.id),
                            )
                          }
                        />{" "}
                        Select game
                      </label>
                    )}
                    <strong className="library-row-title">
                      <GamePlayers
                        white={r.white}
                        black={r.black}
                        result={r.status === "Completed" ? r.result : undefined}
                      />{" "}
                      <span className="library-outcome">
                        {r.status === "In progress"
                          ? r.status
                          : r.result === "*"
                            ? r.status
                            : r.result}
                      </span>
                      {r.saved && <SavedMarker />}
                      {r.analysed && (
                        <span className="review-badge">
                          <GameIcon name="analyse" /> Analysed
                        </span>
                      )}
                    </strong>
                    {r.title !== r.players && <small>{r.title}</small>}
                    <small>
                      {(!portrait || sort !== "played") && r.dateLabel + " · "}
                      {r.control}
                      {r.current && (
                        <span className="current-game-label">
                          Current review
                        </span>
                      )}
                    </small>
                  </div>
                  <div className="library-card-actions">
                    <button
                      className={
                        r.status === "In progress" ? "primary" : undefined
                      }
                      disabled={busy}
                      aria-label={
                        r.status === "In progress"
                          ? "Resume game"
                          : "Open review"
                      }
                      onClick={() =>
                        void action(async () => {
                          try {
                            sessionStorage.setItem(scrollKey, String(scrollY));
                          } catch {}
                          const original = stageWanted
                            ? await stagedOpen(r.id, r.playId)
                            : undefined;
                          if (original && !original.play) {
                            if (!original.saved)
                              throw Error("This game is no longer saved.");
                            onOpen(original.saved.session);
                            return;
                          }
                          const selectedPlay = original?.play ?? r.legacy?.play;
                          if (selectedPlay) {
                            const latest = await getPlaySession(
                              selectedPlay.id,
                            );
                            if (!latest)
                              throw Error("This game is no longer saved.");
                            const settled = settlePlayTimeout(latest);
                            if (settled.status === "in-progress") {
                              onPlay(latest);
                              return;
                            }
                            if (settled !== latest) {
                              await savePlaySession(settled);
                              onInvalidatePlay(settled.id);
                            }
                            const pgn = playPgn(settled);
                            const review = await getSavedGame(pgn);
                            onOpen(
                              review?.session ?? {
                                ...newSession(pgn, options),
                                source: "pgn",
                                sessionType: settled.sessionType,
                                practiceSourceLabel:
                                  settled.practiceSource?.label,
                                running: true,
                              },
                            );
                            return;
                          }
                          const review = await getSavedGame(r.id);
                          if (!review)
                            throw Error("This game is no longer saved.");
                          onOpen(review.session);
                        }, "")
                      }
                    >
                      <GameIcon name="play" />{" "}
                      {r.status === "In progress" ? "Resume" : "Review"}
                    </button>
                    {r.playId && r.status === "In progress" && (
                      <button
                        aria-label="Open review"
                        title={
                          r.hasMoves
                            ? "Review played moves"
                            : "Play a move to open Review"
                        }
                        disabled={busy || !r.hasMoves}
                        onClick={() =>
                          void action(async () => {
                            const original = stageWanted
                              ? await stagedOpen(r.id, r.playId)
                              : undefined;
                            const played = await getPlaySession(
                              original?.play?.id ?? r.playId!,
                            );
                            if (!played?.moves.length)
                              throw Error(
                                "No saved moves are available to review.",
                              );
                            const pgn = playPgn({ ...played, taggedPgn: true });
                            const saved = await getSavedGame(pgn);
                            onOpen({
                              ...(saved?.session ?? {
                                ...newSession(pgn, options),
                                source: "pgn",
                                sessionType: played.sessionType,
                                practiceSourceLabel:
                                  played.practiceSource?.label,
                                running: true,
                              }),
                              ply: played.moves.length,
                            });
                          }, "")
                        }
                      >
                        <GameIcon name="analyse" /> Review
                      </button>
                    )}
                    <button
                      aria-label="Details"
                      title="Details"
                      onClick={() =>
                        stageWanted
                          ? void action(async () => {
                              const original = await stagedOpen(r.id);
                              const row = libraryRows(
                                original.saved ? [original.saved] : [],
                                original.play ? [original.play] : [],
                                stageView!.snapshot.now,
                              )[0];
                              if (!row)
                                throw Error("This game is no longer saved.");
                              setDetails(row);
                            }, "")
                          : setDetails(r.legacy!)
                      }
                    >
                      {portrait ? <GameIcon name="more" /> : "Details"}
                    </button>
                  </div>
                </article>
              </Fragment>
            ))}
          </div>
          {pagination}
          {section === "imports" &&
            (!stageWanted || !!stageView) &&
            !currentSaved &&
            current.source === "pgn" && (
              <div className="continue-card saved-game-current">
                <div>
                  <small>
                    {current.pgn.trim() === demo.trim()
                      ? "Sample review"
                      : currentSaved
                        ? "Current review · Saved"
                        : "Current review · Not saved"}
                  </small>
                  <strong>
                    {currentHeaders.White || "White"} vs{" "}
                    {currentHeaders.Black || "Black"}
                  </strong>
                  <small>
                    {current.ply
                      ? "Move " + Math.ceil(current.ply / 2)
                      : "Starting position"}{" "}
                    · {gameStatus(current)}
                  </small>
                </div>
                <div className="games-actions">
                  <button onClick={() => onOpen(current)}>
                    Continue reviewing
                  </button>
                  <button
                    aria-label="Save game"
                    title="Save game"
                    disabled={busy}
                    onClick={() =>
                      void action(() => saveGame(current), "Game saved.")
                    }
                  >
                    <GameIcon name="save" />
                  </button>
                </div>
              </div>
            )}
          {undo && (
            <p role="status">
              Removed {undo.name}.{" "}
              <button
                onClick={() =>
                  void action(async () => {
                    await replaceSavedGame(undo);
                    setUndo(null);
                  }, "Game restored.")
                }
              >
                Undo delete
              </button>
            </p>
          )}
        </section>
      )}
      {recentView && (
        <section className="games-online" aria-label="Chess.com import">
          <div className="games-toolbar account-tools">
            <form
              style={{ display: "contents" }}
              onSubmit={(e) => {
                e.preventDefault();
                if (monthMode) void archive.reloadIndex();
                else void fetchGames(true);
              }}
            >
              <input
                aria-label="Chess.com username"
                placeholder="Chess.com username"
                list="recent-chess-players"
                value={username}
                onChange={(e) => changeUsername(e.target.value)}
                disabled={!!job}
              />
              <datalist id="recent-chess-players">
                {recentPlayers.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <button
                aria-label={monthMode ? "Load archive months" : "Load games"}
                title={
                  monthMode
                    ? "Refresh archive months"
                    : "Load latest games (refresh results)"
                }
                disabled={browseBusy || !!job || !username.trim()}
              >
                <GameIcon name={profile ? "refresh" : "search"} />
                {(!portrait || !displayProfile) &&
                  (monthMode
                    ? portrait
                      ? ""
                      : " Load months"
                    : " Load games")}
              </button>
            </form>
          </div>
          {!portrait && (
            <TabStrip
              label="Chess.com history scope"
              active={archive.mode}
              items={[
                { id: "recent", label: "Recent" },
                { id: "month", label: "By month" },
              ]}
              onSelect={(value) => {
                if (value !== archive.mode) changeScope(value);
              }}
            />
          )}
          {portrait && monthMode && (
            <ArchiveCalendar
              archive={archive}
              locked={!!job}
              exit={() => changeScope("recent")}
            />
          )}
          {!portrait && monthMode && (
            <div
              className="games-toolbar archive-date-controls"
              aria-label="Archive month controls"
            >
              {archive.index && archive.options.length > 0 && (
                <>
                  <label>
                    Archive year and month
                    <select
                      aria-label="Select archive month"
                      value={archive.selected}
                      disabled={!!job}
                      onChange={(e) => archive.chooseMonth(e.target.value)}
                    >
                      {archive.options.map((key) => (
                        <option key={key} value={key}>
                          {dateGroupLabel(key, true)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="primary"
                    disabled={archive.busy || !!job || !archive.selected}
                    onClick={() => void archive.loadMonth()}
                  >
                    Load month
                  </button>
                  <button
                    disabled={archive.busy || !!job}
                    onClick={() =>
                      void (archive.missingSources
                        ? archive.fillAll()
                        : archive.refreshLatest())
                    }
                  >
                    {archive.missingSources
                      ? archive.lastGeneratedAt
                        ? "Resume all history"
                        : "Generate all history"
                      : "Refresh latest"}
                  </button>
                  {archive.lastGeneratedAt > 0 && (
                    <small>
                      {archive.storageWarning
                        ? "Activity generated this session"
                        : "Activity saved on this device"}{" "}
                      · {new Date(archive.lastGeneratedAt).toLocaleDateString()}
                    </small>
                  )}
                  {archive.busy && (
                    <p role="status">
                      Loading {archive.progress || "activity…"}{" "}
                      <button onClick={archive.cancel}>Cancel</button>
                    </p>
                  )}
                  {archive.storageWarning && (
                    <p role="status">{archive.storageWarning}</p>
                  )}
                </>
              )}
              {archive.index && !archive.options.length && (
                <p role="status">
                  No archive months are listed for this account.
                </p>
              )}
              {!archive.index && !archive.busy && !archive.error && (
                <p>Load the account’s archive months, then choose a month.</p>
              )}
              {archive.error && <p role="alert">{archive.error}</p>}
              {archive.coverage && (
                <p
                  role={
                    archive.coverage.failed.length || archive.coverage.invalid
                      ? "alert"
                      : "status"
                  }
                >
                  {archive.coverage.games.length}{" "}
                  {archive.coverage.games.length === 1 ? "game" : "games"}{" "}
                  loaded · {dateGroupLabel(archive.coverage.month, true)} (local
                  dates).
                  {archive.coverage.failed.length || archive.coverage.invalid
                    ? " Partial archive coverage; retry month to check missing games."
                    : " All required listed archive months loaded."}
                </p>
              )}
            </div>
          )}
          {!portrait &&
            monthMode &&
            archive.selected &&
            !archive.busy &&
            archive.summaries[archive.selected] &&
            !archive.coverage && (
              <CachedChesscomActivityCalendar
                month={archive.selected}
                summary={archive.summaries[archive.selected]}
              />
            )}
          {onlineSavedReady && monthMode && archive.coverage && (
            <ChesscomActivityCalendar
              coverage={archive.coverage}
              games={baseVisibleOnline}
              inline={portrait}
              open={archive.activityOpen}
              day={archive.day}
              onToggle={() => archive.setActivityOpen(!archive.activityOpen)}
              onDay={(day) => {
                locatedCurrent.current = true;
                setPage(0);
                archive.setDay(day);
              }}
              disabled={!!job}
            />
          )}
          <div className="games-toolbar">
            {searching && (
              <input
                autoFocus={searchOpen}
                aria-label="Search games"
                placeholder="Opponent or ECO…"
                value={onlineQuery}
                onChange={(e) => setOnlineQuery(e.target.value)}
              />
            )}
            {!portrait && (
              <button onClick={() => setFiltersOpen(true)}>Filters</button>
            )}
            {filtersOpen && (
              <Dialog title="Filters" onClose={() => setFiltersOpen(false)}>
                <div className="library-filter-fields">
                  <label>
                    Speed
                    <select
                      value={speed}
                      onChange={(e) => setSpeed(e.target.value)}
                    >
                      {["all", "bullet", "blitz", "rapid", "daily"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Result
                    <select
                      value={outcome}
                      onChange={(e) => setOutcome(e.target.value)}
                    >
                      {["all", "win", "loss", "draw"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {!monthMode && (
                    <label>
                      {" "}
                      Group dates
                      <select
                        value={groupMonths ? "month" : "day"}
                        onChange={(e) =>
                          setGroupMonths(e.target.value === "month")
                        }
                      >
                        <option value="day">Day</option>
                        <option value="month">Year and month</option>
                      </select>
                    </label>
                  )}
                  <label>
                    Review status
                    <select
                      value={onlineReview}
                      onChange={(e) => setOnlineReview(e.target.value)}
                    >
                      <option value="all">All games</option>
                      <option value="analysed">Analysed</option>
                      <option value="pending">Pending</option>
                    </select>
                  </label>
                </div>
                <div className="library-filter-footer">
                  <p role="status">
                    {onlineSavedReady ? (
                      <>
                        {visibleOnline.length} matching{" "}
                        {visibleOnline.length === 1 ? "game" : "games"}
                      </>
                    ) : (
                      "Saved status unavailable"
                    )}
                  </p>
                  <button
                    className="primary"
                    onClick={() => setFiltersOpen(false)}
                  >
                    Done
                  </button>
                </div>
              </Dialog>
            )}
          </div>
          {(onlineQuery ||
            speed !== "all" ||
            outcome !== "all" ||
            onlineReview !== "all") && (
            <div className="library-filter-summary">
              {onlineQuery && (
                <button onClick={() => setOnlineQuery("")}>
                  {onlineQuery} ×
                </button>
              )}
              {speed !== "all" && (
                <button onClick={() => setSpeed("all")}>{speed} ×</button>
              )}
              {outcome !== "all" && (
                <button onClick={() => setOutcome("all")}>{outcome} ×</button>
              )}
              {onlineReview !== "all" && (
                <button onClick={() => setOnlineReview("all")}>
                  {onlineReview === "analysed" ? "Analysed" : "Pending"} ×
                </button>
              )}
              <button
                onClick={() => {
                  setOnlineReview("all");
                  setOnlineQuery("");
                  setSpeed("all");
                  setOutcome("all");
                }}
              >
                Reset filters
              </button>
            </div>
          )}
          <div
            className="games-actions filtered-actions"
            aria-label="Filtered game actions"
          >
            {!portrait && onlineSavedReady && (
              <>
                <span>{visibleOnline.length} matching games</span>
                {onlineCommands}
              </>
            )}
            {job && (
              <button onClick={() => abort.current?.abort()}>Stop job</button>
            )}
          </div>
          {progress && <p role="status">{progress}</p>}
          {!monthMode && onlineError && (
            <p role="alert">
              {onlineError}{" "}
              <button
                disabled={onlineBusy || !!job}
                onClick={() => void fetchGames(true)}
              >
                Retry fetch
              </button>
            </p>
          )}
          {browseBusy && <p role="status">Loading games…</p>}
          {!monthMode && !browseBusy && profile && (
            <small>
              {online.length} recent games loaded for {profile} (latest 100
              maximum)
            </small>
          )}
          <div className="games-list" ref={listRef}>
            {visibleOnline
              .slice(pageStart, pageStart + pageSize)
              .map((g, i) => {
                const h = onlineHeaders.get(g)!,
                  result = formatResult(g, displayProfile, h),
                  savedGame = savedById.get(onlineIds.get(g.url) || "");
                const commands = (
                  <>
                    {" "}
                    <button
                      aria-label="Save game"
                      title="Save game"
                      onClick={() => {
                        setRowMenu(null);
                        void action(
                          () =>
                            saveGame(
                              {
                                ...newSession(g.pgn, options),
                                source: "chesscom",
                              },
                              undefined,
                              {
                                sourceUrl: g.url,
                                playedAt: gameLocalDay(g)
                                  ? g.end_time * 1000
                                  : undefined,
                                timeClass: g.time_class,
                                downloadOnly: false,
                              },
                            ),
                          "Game saved.",
                        );
                      }}
                    >
                      <GameIcon name="save" />
                      {portrait && " Save game"}
                    </button>
                    <button
                      aria-label="Export PGN"
                      title="Export PGN"
                      onClick={() =>
                        downloadFile(
                          "game.pgn",
                          g.pgn,
                          "application/x-chess-pgn",
                        )
                      }
                    >
                      <GameIcon name="export" /> Export{portrait && " PGN"}
                    </button>
                  </>
                );
                const byMonth = !monthMode && groupMonths;
                const day = gameDateGroup(g, byMonth);
                return (
                  <Fragment key={g.url}>
                    {(portrait ||
                      monthMode ||
                      groupMonths ||
                      day === "unknown") &&
                      (i === 0 ||
                        gameDateGroup(
                          visibleOnline[pageStart + i - 1],
                          byMonth,
                        ) !== day) && (
                        <h3 className="games-day">
                          {dateGroupLabel(day, byMonth)}
                        </h3>
                      )}
                    <article
                      key={g.url}
                      className={
                        "game-row cc-game-card outcome-" +
                        result.outcome +
                        (onlineIds.get(g.url) === currentId
                          ? " is-current"
                          : "")
                      }
                      aria-current={
                        onlineIds.get(g.url) === currentId ? "true" : undefined
                      }
                    >
                      <ListNumber position={pageStart + i + 1} total={total} />
                      <div className="game-row-info">
                        <strong>
                          <GamePlayers
                            white={g.white?.username || h.White || "White"}
                            black={g.black?.username || h.Black || "Black"}
                            result={
                              h.Result ??
                              (g.white?.result === "win"
                                ? "1-0"
                                : g.black?.result === "win"
                                  ? "0-1"
                                  : undefined)
                            }
                          />{" "}
                          · {result.label}
                        </strong>
                        <small>
                          {formatTimeControl(g.time_control, g.time_class)}
                          {(!portrait || byMonth) &&
                            " · " +
                              dateGroupLabel(gameDateGroup(g, false), false)}
                          {h.ECO && " · " + h.ECO}
                        </small>
                        {savedGame && (
                          <div className="game-status-badges">
                            <SavedMarker />
                            {onlineAnalysed(g) && (
                              <span className="review-badge">
                                <GameIcon name="analyse" /> Analysed
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="library-card-actions">
                        <button
                          className={portrait ? "row-review" : "primary"}
                          aria-label="Review game"
                          title="Review game"
                          onClick={(event) => {
                            const row =
                              event.currentTarget.closest(".cc-game-card");
                            const id = onlineIds.get(g.url);
                            calendarReviewReturn =
                              calendarReturnScope && row && id
                                ? {
                                    scope: calendarReturnScope,
                                    id,
                                    url: g.url,
                                    top: row.getBoundingClientRect().top,
                                    neighbours: [
                                      visibleOnline[pageStart + i + 1],
                                      visibleOnline[pageStart + i - 1],
                                    ].flatMap((neighbour) => {
                                      if (!neighbour) return [];
                                      const neighbourId = onlineIds.get(
                                        neighbour.url,
                                      );
                                      return neighbourId
                                        ? [
                                            {
                                              id: neighbourId,
                                              url: neighbour.url,
                                            },
                                          ]
                                        : [];
                                    }),
                                  }
                                : undefined;
                            if (calendarReviewReturn) {
                              try {
                                sessionStorage.setItem(
                                  scrollKey,
                                  String(scrollY),
                                );
                              } catch {}
                            }
                            if (
                              savedGame &&
                              gameStatus(savedGame.session) === "Analysed"
                            )
                              onOpen(savedGame.session);
                            else onImport(g.pgn, "chesscom");
                          }}
                        >
                          <GameIcon name="play" />
                          {!portrait && " Review"}
                        </button>
                        {!portrait ? (
                          commands
                        ) : (
                          <button
                            aria-label="Game actions"
                            title="Game actions"
                            onClick={() => setRowMenu(g.url)}
                          >
                            <GameIcon name="more" />
                          </button>
                        )}
                        {rowMenu === g.url && (
                          <Dialog
                            title="Game actions"
                            onClose={() => setRowMenu(null)}
                          >
                            <div className="list-commands">{commands} </div>
                          </Dialog>
                        )}
                      </div>
                    </article>
                  </Fragment>
                );
              })}
          </div>
          {pagination}
          {!browseBusy &&
            onlineSavedReady &&
            displayProfile &&
            !visibleOnline.length &&
            (!monthMode ||
              !(
                archive.coverage?.failed.length || archive.coverage?.invalid
              )) && <p>No games match these filters.</p>}
        </section>
      )}
      {isChessCom && savedOnly && downloads.length > 0 && (
        <section aria-label="Download manager">
          <h2>Saved download collections</h2>

          {job && (
            <button onClick={() => abort.current?.abort()}>Pause job</button>
          )}
          {progress && <p role="status">{progress}</p>}
          <p className="muted">
            Analysis uses {options.engine.name}, depth {options.depth},{" "}
            {options.movetime / 1000}s/position. Completed compatible results
            are reused.
          </p>
          {downloads.map((c, i) => {
            const ready = stageWanted
              ? !!stageView?.collectionTotals
              : !library.loading && !library.error;
            const sum = stageView?.collectionTotals?.find(
              (entry) => entry.id === c.id,
            );
            const games = stageWanted
              ? []
              : library.games.filter((g) => g.collections?.includes(c.id));
            const count = stageWanted ? (sum?.games ?? 0) : games.length,
              done = stageWanted
                ? (sum?.analysed ?? 0)
                : games.filter((g) => gameStatus(g.session) === "Analysed")
                    .length,
              bytes = stageWanted
                ? (sum?.pgnBytes ?? 0)
                : new Blob(games.map((g) => g.session.pgn)).size;
            return (
              <article className="download-card" key={c.id}>
                <h3>
                  <ListNumber position={i + 1} total={downloads.length} />@
                  {c.username}
                </h3>
                <p>
                  {ready ? (
                    <>
                      {count} games · {c.finished.length}/{c.archives.length}{" "}
                      months · {done} analysed · {(bytes / 1048576).toFixed(1)}{" "}
                      MB PGN
                    </>
                  ) : (
                    "Loading collection totals…"
                  )}
                </p>
                <small>
                  Download:{" "}
                  {c.state === "downloading" && !job ? "paused" : c.state} ·
                  Analysis:{" "}
                  {c.analysis === "running" && !job ? "paused" : c.analysis}
                </small>
                {c.error && <p role="alert">{c.error}</p>}
                {c.skipped > 0 && (
                  <p>
                    {c.skipped} unsupported or unreadable entries encountered.
                  </p>
                )}
                <div className="games-actions">
                  <button
                    disabled={!!job}
                    onClick={() => void runJob("download", c)}
                  >
                    {c.state === "complete"
                      ? "Refresh downloads"
                      : "Resume download"}
                  </button>
                  <button
                    disabled={!!job || running || !ready || !count}
                    onClick={() => void runJob("analyse", c)}
                  >
                    Analyse downloaded games
                  </button>
                  <button
                    onClick={() => {
                      setCollectionFilter(c.id);
                      setFilter("all");
                    }}
                  >
                    View games
                  </button>
                  <details>
                    <summary>Export / manage</summary>
                    <button
                      disabled={!ready || busy}
                      onClick={() =>
                        void action(
                          () => exportCollection(c),
                          "Collection PGN exported.",
                        )
                      }
                    >
                      Export all PGN
                    </button>
                    <button
                      disabled={!ready || busy}
                      onClick={() =>
                        void action(
                          () => exportCollection(c, true),
                          "Collection backup exported.",
                        )
                      }
                    >
                      Export backup JSON
                    </button>
                    <button disabled={!!job} onClick={() => setRemove(c)}>
                      Remove download
                    </button>
                  </details>
                </div>
              </article>
            );
          })}
          {!downloads.length && <p>No archive downloads yet.</p>}
          <small>
            PGN contains moves only. JSON backup includes stored review sessions
            and analysis. Browser storage is local and can be cleared by the
            browser.
          </small>
        </section>
      )}
      {importOpen && (
        <Dialog title="Import PGN" onClose={() => setImportOpen(false)}>
          <p>
            Paste a single game or choose a PGN file. Text drafts stay on this
            device until imported or discarded.
          </p>
          {draft && (
            <button onClick={() => changeDraft("")}>Discard PGN draft</button>
          )}
          <label className="file-button">
            Import .pgn
            <input
              type="file"
              accept=".pgn,.txt"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (file.size > 1000000) {
                  setImportError("Choose a PGN smaller than 1 MB.");
                  return;
                }
                try {
                  const text = await file.text();
                  changeDraft(text);
                  importPgn(text);
                } catch {
                  setImportError("Could not read this file.");
                }
              }}
            />
          </label>
          <label>
            Game PGN
            <textarea
              aria-label="Game PGN"
              value={draft}
              maxLength={PGN_DRAFT_LIMIT}
              onChange={(e) => changeDraft(e.target.value)}
              spellCheck={false}
            />
          </label>
          {importError && <p role="alert">{importError}</p>}
          <div className="games-actions">
            <button
              className="primary"
              aria-label="Import game"
              onClick={() => importPgn(draft)}
            >
              Import game →
            </button>
            <button onClick={() => importPgn(demo)}>Load Opera Game</button>
          </div>
        </Dialog>
      )}
      {details && (
        <Dialog title="Game details" onClose={() => setDetails(null)}>
          <h3>{details.title}</h3>
          <dl className="library-metadata">
            {Object.entries({
              White: details.h.White,
              Black: details.h.Black,
              Source: details.source,
              "Game type": details.type,
              "Game status": details.status,
              Result: details.result === "*" ? "Undecided" : details.result,
              "Review status": details.saved
                ? gameStatus(details.saved.session)
                : "Not analysed",
              ...(details.play ? {} : { "Date played": details.dateLabel }),
              "Time control": details.control,
              ...(details.play ? playDetails(details.play) : {}),
            })
              .filter(([, value]) => value)
              .map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          <div className="games-actions">
            <button
              onClick={() =>
                downloadFile(
                  "chesslens-game.pgn",
                  details.pgn,
                  "application/x-chess-pgn",
                )
              }
            >
              <GameIcon name="export" />
              Export PGN
            </button>
            <button
              onClick={() => {
                if (stageWanted) fallBackStage();
                setRename(details);
                setName(details.title);
                setDetails(null);
              }}
            >
              <GameIcon name="edit" />
              Rename
            </button>
            <button
              onClick={() => {
                if (stageWanted) fallBackStage();
                setDeleting(details);
                setDetails(null);
              }}
            >
              <GameIcon name="delete" />
              Delete
            </button>
          </div>
        </Dialog>
      )}
      {deleting && (
        <Dialog title="Delete game?" onClose={() => setDeleting(null)}>
          <p>Remove {deleting.title} from this device?</p>
          {stageFallback && !mutationTarget(deleting) && (
            <p role="status">
              {library.loading
                ? "Loading original game…"
                : "Game changed or unavailable. Reopen details."}
            </p>
          )}
          <button onClick={() => setDeleting(null)}>Keep game</button>
          <button
            disabled={busy || !mutationTarget(deleting)}
            onClick={() =>
              void action(async () => {
                const target = mutationTarget(deleting);
                if (!target) throw Error("Game changed. Reopen details.");
                if (
                  target.saved &&
                  !allRows.some(
                    (other) =>
                      other.id !== target.id &&
                      other.saved?.id === target.saved?.id,
                  )
                ) {
                  await deleteSavedGame(target.saved.id);
                  if (!target.play) setUndo(target.saved);
                }
                if (target.play) {
                  for (const old of library.games) {
                    if (
                      old.id !== target.saved?.id &&
                      headers(old.session.pgn).ChessLensId === target.play.id
                    )
                      await deleteSavedGame(old.id);
                  }
                  await deletePlaySession(target.play.id);
                  onInvalidatePlay(target.play.id);
                }
                setDeleting(null);
              }, "Game removed.")
            }
          >
            Delete game
          </button>
        </Dialog>
      )}
      {rename && (
        <Dialog title="Rename game" onClose={() => setRename(null)}>
          {stageFallback && !mutationTarget(rename) && (
            <p role="status">
              {library.loading
                ? "Loading original game…"
                : "Game changed or unavailable. Reopen details."}
            </p>
          )}
          <label>
            Game name
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
            />
          </label>
          <button
            disabled={busy || !name.trim() || !mutationTarget(rename)}
            onClick={() =>
              void action(async () => {
                const target = mutationTarget(rename);
                if (!target) throw Error("Game changed. Reopen details.");
                if (target.play)
                  await renamePlaySession(target.play.id, name.trim());
                else if (target.saved)
                  await saveGame(target.saved.session, name.trim(), {
                    downloadOnly: target.saved.downloadOnly,
                  });
                setRename(null);
              }, "Game renamed.")
            }
          >
            Save name
          </button>
        </Dialog>
      )}
      {remove && (
        <Dialog title="Remove download" onClose={() => setRemove(null)}>
          <p>
            Remove @{remove.username}'s download and games stored only by this
            download? Independently saved games and games in other downloads are
            kept. Your active review remains available.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              void action(async () => {
                await removeCollection(remove);
                setDownloads(await collections());
                setRemove(null);
              }, "Download removed.")
            }
          >
            Remove downloaded games
          </button>
        </Dialog>
      )}
    </div>
  );
}

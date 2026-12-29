import { timedAssessmentTrack } from "./conversionAssessment";
import { usePortraitPhone } from "./usePortraitPhone";
import { GameWinner } from "./GameWinner";
import { LearnHeading } from "./LearnHeading";
import brandKnightUrl from "./assets/stitch/brand-knight.svg";
import { isDarkSquare } from "./boardGeometry";
import {
  AppAppearanceSettings,
  defaultAppearance,
  isAppAppearance,
  themeMode,
} from "./AppAppearance";
import { PlayGame, type PlayRequest } from "./PlayGame";
import { masterOpenings } from "./openingCatalogue";
import {
  listPlaySessions,
  type PlaySession,
  type PlayPracticeSource,
  type PlaySessionType,
} from "./playStorage";
import { GameReviewProfile } from "./GameReviewProfile";
import { MoveGradeIcon } from "./MoveGradeIcon";
import { GameIcon } from "./GameIcon";
import { rememberedUsername } from "./latestGame";
import { JobManager } from "./JobManager";
import { StorageSettings } from "./StorageSettings";
import { BackupSettings } from "./BackupSettings";
import { LatestGameSync } from "./LatestGameSync";
// Keep the existing Games styles eager, in the original import order.
import "./archive-calendar.css";
import "./list-number.css";
import "./games.css";
import { reviewAlternatives, restoredAlternative } from "./alternatives";
import type { LearnRestoreRequest, LearnTab } from "./LearningHub";
import { isReplaySpeed, type ReplaySpeed } from "./replaySpeed";
import { useSettingsPage, usePreference, isBoolean } from "./preferences";
import { AnalysisStatus } from "./AnalysisStatus";
import { SavedGames } from "./SavedGames";
import {
  cacheGameAnalysis,
  canonicalPgn,
  getSavedGame,
  loadGameAnalysis,
  clearSavedGames,
  loadReview,
  readAnalysisSettings,
  writeAnalysisSettings,
  persistReview,
  checkpoint,
  updateSavedGame,
  saveGame,
  sameOptions,
  type ReviewSession,
} from "./reviewStorage";
import { cached, saveCached, clearGameCache } from "./gameCache";
import { playMoveSound } from "./moveSound";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Chess, DEFAULT_POSITION, type Square } from "chess.js";
import {
  accuracy,
  expectedPointLoss,
  isCriticalGrade,
  moveAccuracy,
  reviewLoss,
  classify,
  demo,
  describeEvaluation,
  labels,
  parseGame,
  pvToSan,
  type Evaluation,
  type Grade,
} from "./game";
import { BoardArrows } from "./BoardArrows";
import {
  BoardAppearance,
  BoardMoveBadge,
  ChessPiece,
  readBoardPreferences,
  type BoardPreferences,
} from "./BoardAppearance";
import { ReplayNavigation } from "./ReplayNavigation";
import { scrollReviewPane } from "./reviewPaneScroll";
import { CapturedMaterial } from "./CapturedMaterial";
import {
  capturedPieces,
  addCapture,
  materialCount,
  type CaptureLedger,
} from "./material";
import { EvalGraph } from "./EvalGraph";
import { analyse, defaultOptions, type AnalysisOptions } from "./engine";
import { EngineSettings, BetterMoves } from "./ReviewControls";
import {
  fetchPlayerProfile,
  fetchPlayerArchives,
  fetchMonthGames,
  formatArchiveLabel,
  formatResult,
  formatTimeControl,
  type ChessComGame,
  type ChessComPlayer,
} from "./chesscom";
import {
  MobileNavigation,
  MoreNavigation,
  PageScrollFeedback,
  TouchSettings,
  readPreferences,
  touchTick,
  type MobileView,
  type TouchPreferences,
} from "./MobileShell";
import { MoveDetails } from "./MoveDetails";
import { initAppHistory, useHistoryBack } from "./appHistory";
// Keep shared styling eager and in the existing cascade order.
import "./coordinates.css";
import "./learning.css";
import "./learn-mobile-lists.css";
import "./style.css";
import "./review-workspace.css";
import "./app-appearance.css";
import "./workspace-layout.css";

// Do not evaluate the learning catalogue while restoring Review. Keep the
// existing hidden opening session mounted once it has actually been visited.
const LearningHub = React.lazy(() =>
  import("./LearningHub").then((module) => ({ default: module.LearningHub })),
);
const GamesWorkspace = React.lazy(() =>
  import("./GamesWorkspace").then((module) => ({
    default: module.GamesWorkspace,
  })),
);
const WeaknessDashboard = React.lazy(() =>
  import("./LearningHub").then((module) => ({
    default: module.WeaknessDashboard,
  })),
);

class DeferredViewBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <section className="panel">
          <p role="alert">
            This view could not load. Your saved games are kept.
          </p>
          <button onClick={() => window.location.reload()}>
            Reload ChessLens
          </button>
        </section>
      );
    return (
      <React.Suspense fallback={<p role="status">Loading view…</p>}>
        {this.props.children}
      </React.Suspense>
    );
  }
}

function App({
  restored,
  storageWarning,
  stagedReader,
}: {
  restored: ReviewSession | null;
  storageWarning: string;
  stagedReader?: import("./stagedSavedReader").StagedSavedReader;
}) {
  const [activePlay, setActivePlay] = useState<PlaySession | null>(null);
  const [playRequest, setPlayRequest] = useState<PlayRequest | null>(null);
  const [playInstance, setPlayInstance] = useState(0);
  const [playLocked, setPlayLocked] = useState(false);
  const [learnTab, setLearnTab] = useState<LearnTab>("home");
  const [coachPosition, setCoachPosition] = useState<ReviewSession | null>(
    null,
  );
  const [lastExploredMove, setLastExploredMove] = useState<{
    before: string;
    after: string;
    san: string;
  } | null>(null);
  const [selectedOpening, setSelectedOpening] = useState<string>();
  const [learnRestore, setLearnRestore] = useState<LearnRestoreRequest | null>(
    null,
  );
  const [sessionProvenance, setSessionProvenance] = useState<{
    sessionType?: PlaySessionType;
    practiceSourceLabel?: string;
  }>(() => ({
    sessionType: restored?.sessionType,
    practiceSourceLabel: restored?.practiceSourceLabel,
  }));
  const [storageError, setStorageError] = useState(storageWarning);
  const [appAppearance, setAppAppearance] = usePreference(
    "chesslens-app-appearance-v1",
    defaultAppearance,
    isAppAppearance,
    setStorageError,
  );
  const [backupBusy, setBackupBusy] = useState(false);
  const [latestBusy, setLatestBusy] = useState(false);
  const [gamesBusy, setGamesBusy] = useState(false);
  const [activePgn, setActivePgn] = useState(restored?.pgn || demo);
  const [initialOptions] = useState(readAnalysisSettings);
  const resumePending = useRef(restored?.running || false);
  const compatible = restored && sameOptions(restored.options, initialOptions);

  const portrait = usePortraitPhone();
  const [mobileView, setMobileView] = useState<MobileView>(
    restored?.view || "review",
  );
  const [chromeHidden, setChromeHidden] = useState(false);
  const [gameSource, setGameSource] = useState<"pgn" | "chesscom">(
    restored?.source || "pgn",
  );
  const [touchPreferences, setTouchPreferences] =
    useState<TouchPreferences>(readPreferences);
  const [notice, setNotice] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<{
    pgn: string;
    grade: Grade;
    color: "w" | "b";
  } | null>(null);
  const selectMobileView = (view: MobileView) => {
    if (playLocked && view !== "play") {
      setNotice(
        "Finish saving or export and resolve the unsaved move before leaving.",
      );
      return;
    }
    if (
      mobileView === "play" &&
      view !== "play" &&
      activePlay &&
      activePlay.status !== "in-progress"
    )
      setPlayRequest(null);
    if (view === "play") {
      controller.current?.abort();
      generation.current++;
      resumePending.current = false;
      setRunning(false);
    }
    if (view !== "review") {
      setBoardFocused(false);
      if (view !== "coach" && view !== "insights") setCategoryFilter(null);
    }
    setMobileView(view);
    setIsPlaying(false);
    setError("");

    touchTick(touchPreferences.haptics);
  };
  const updateTouchPreferences = (next: TouchPreferences) => {
    setTouchPreferences(next);
    try {
      localStorage.setItem("chesslens-touch", JSON.stringify(next));
    } catch {
      setStorageError("Touch settings could not be saved on this device.");
    }
  };
  const returnToMore = () => {
    selectMobileView("more");
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>(
          `.more-destinations [data-destination="${mobileView}"]`,
        )
        ?.focus(),
    );
  };
  useEffect(() => initAppHistory(), []);
  useHistoryBack(
    mobileView !== "review",
    () => {
      if (playLocked) {
        setNotice(
          "Finish saving or export and resolve the unsaved move before leaving.",
        );
        return false;
      }
      if (portrait && (mobileView === "settings" || mobileView === "patterns"))
        returnToMore();
      else selectMobileView("review");
    },
    1,
  );
  useSettingsPage(mobileView, setStorageError);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  const [boardPreferences, setBoardPreferences] =
    useState<BoardPreferences>(readBoardPreferences);
  const [boardFocused, setBoardFocused] = useState(false);
  useHistoryBack(
    mobileView === "review" && boardFocused,
    () => setBoardFocused(false),
    5,
  );
  const updateBoardPreferences = (next: BoardPreferences) => {
    setBoardPreferences(next);
    try {
      localStorage.setItem("chesslens-board", JSON.stringify(next));
    } catch {
      setStorageError("Board settings could not be saved on this device.");
    }
  };
  useEffect(() => {
    if (!boardFocused) return;
    const previous = document.body.style.overflow;
    const active = document.activeElement as HTMLElement | null;
    const restore =
      (active
        ?.closest("details")
        ?.querySelector("summary") as HTMLElement | null) || active;
    const frame = requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>(".focus-exit")?.focus(),
    );
    document.body.style.overflow = "hidden";
    const escape = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector(".replay-navigation .replay-menu[open]")
      )
        setBoardFocused(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      cancelAnimationFrame(frame);
      if (restore?.isConnected) restore.focus();
      document.removeEventListener("keydown", escape);
    };
  }, [boardFocused]);
  const [game, setGame] = useState(() => parseGame(restored?.pgn || demo));
  const [pgn, setPgn] = useState(restored?.pgn || demo),
    [ply, setPly] = useState(restored?.ply || 0),
    [flipped, setFlipped] = useState(restored?.flipped || false);
  const [evaluations, setEvaluations] = useState<Record<number, Evaluation>>(
    compatible ? restored.evaluations : {},
  );
  const [running, setRunning] = useState(false),
    [error, setError] = useState("");
  const [promotionChoice, setPromotionChoice] = useState("q");
  const [selected, setSelected] = useState<Square | null>(null),
    [branch, setBranch] = useState<string | null>(restored?.branch || null);
  const [branchMove, setBranchMove] = useState<{
    from: string;
    to: string;
  } | null>(restored?.branchMove || null);
  const [betterMovesOpen, setBetterMovesOpen] = useState(
    restored?.betterMovesOpen || false,
  );
  const rootPly = Math.max(0, ply - 1),
    alternativeRoot = game.fens[rootPly];
  const alternativeEvaluation = evaluations[rootPly];
  const alternativeLines = React.useMemo(
    () => reviewAlternatives(alternativeRoot, alternativeEvaluation),
    [alternativeRoot, alternativeEvaluation],
  );
  const [alternativeIndex, setAlternativeIndex] = useState(
    () =>
      restoredAlternative(
        alternativeRoot,
        alternativeEvaluation,
        restored?.branch,
        restored?.alternativeCursor,
      ).index,
  );
  const [alternativeStep, setAlternativeStep] = useState(
    () =>
      restoredAlternative(
        alternativeRoot,
        alternativeEvaluation,
        restored?.branch,
        restored?.alternativeCursor,
      ).step,
  );
  const activeAlternative =
    alternativeLines[alternativeIndex] || alternativeLines[0];
  const [variationEvaluations, setVariationEvaluations] = useState<
    Record<string, Evaluation>
  >({});
  const [variationStatus, setVariationStatus] = useState("");
  const variationConfig = useRef("");
  const variationFens = React.useMemo(
    () =>
      activeAlternative
        ? [alternativeRoot, ...activeAlternative.moves.map((m) => m.fen)]
        : [],
    [alternativeRoot, activeAlternative],
  );
  const variationFen = variationFens[alternativeStep];
  const variationBefore =
    variationEvaluations[variationFens[alternativeStep - 1]];
  const variationAfter = variationEvaluations[variationFen];
  const variationMove = activeAlternative?.moves[alternativeStep - 1];
  const variationWhite =
    alternativeStep > 0 &&
    new Chess(variationFens[alternativeStep - 1] || alternativeRoot).turn() ===
      "w";
  const variationAccuracy = variationMove
    ? moveAccuracy(
        variationBefore,
        variationAfter,
        variationWhite,
        variationMove.uci,
      )
    : null;
  const variationGrade =
    variationMove && variationBefore && variationAfter
      ? classify(
          variationBefore,
          variationAfter,
          variationMove.uci,
          variationWhite,
        )
      : null;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [branchCaptures, setBranchCaptures] = useState<CaptureLedger | null>(
    restored?.branchCaptures || null,
  );
  const controller = useRef<AbortController | null>(null),
    generation = useRef(0);
  const [install, setInstall] = useState<
    (Event & { prompt: () => Promise<void> }) | null
  >(null);

  const [analysisOptions, setAnalysisOptions] =
    useState<AnalysisOptions>(initialOptions);
  const [resultOptions, setResultOptions] =
    useState<AnalysisOptions>(initialOptions);
  const changeAnalysisOptions = (next: AnalysisOptions) => {
    if (
      sameOptions(next, analysisOptions) &&
      next.cpuMode !== analysisOptions.cpuMode
    ) {
      setAnalysisOptions(next);
      setResultOptions(next);
      try {
        writeAnalysisSettings(next);
      } catch {
        setStorageError("CPU preference could not be saved.");
      }
      return;
    }
    generation.current++;
    controller.current?.abort();
    setRunning(false);
    setEvaluations({});
    resumePending.current = true;
    setAnalysisOptions(next);
    try {
      writeAnalysisSettings(next);
    } catch {
      setStorageError("Engine settings could not be saved on this device.");
    }
    setBranch(null);
    setBetterMovesOpen(false);
    setBranchCaptures(null);
  };

  // Restore the last successful browser, including PGNs, without a network request.
  const [savedBrowser] = useState(() => {
    const session = cached<{
      player: ChessComPlayer;
      archives: string[];
      archive: string;
    }>("browser")?.data;
    if (
      !session?.player?.username ||
      !Array.isArray(session.archives) ||
      typeof session.archive !== "string"
    )
      return null;
    const games = cached<ChessComGame[]>("month:" + session.archive)?.data;
    return Array.isArray(games) ? { ...session, games } : null;
  });
  const [ccUsername, setCcUsername] = useState(() => {
    try {
      return (
        savedBrowser?.player.username ||
        localStorage.getItem("chesslens_cc_user") ||
        ""
      );
    } catch {
      return "";
    }
  });
  const [ccPlayer, setCcPlayer] = useState<ChessComPlayer | null>(
    savedBrowser?.player || null,
  );
  const [ccArchives, setCcArchives] = useState<string[]>(
    savedBrowser?.archives || [],
  );
  const [ccSelectedArchive, setCcSelectedArchive] = useState(
    savedBrowser?.archive || "",
  );
  const [ccGames, setCcGames] = useState<ChessComGame[]>(
    savedBrowser?.games || [],
  );
  const cacheLabel = (archive: string) => {
    const entry = cached("month:" + archive);
    return entry
      ? "Saved on this device · " + new Date(entry.savedAt).toLocaleString()
      : "Games loaded, but local storage is unavailable or this month is too large to save.";
  };
  const [ccCacheInfo, setCcCacheInfo] = useState(() =>
    savedBrowser ? cacheLabel(savedBrowser.archive) : "",
  );
  const [ccLoading, setCcLoading] = useState(false);
  const [ccLoadingMsg, setCcLoadingMsg] = useState("");
  const [ccError, setCcError] = useState("");
  const [ccSpeedFilter, setCcSpeedFilter] = useState<string>(
    restored?.filters?.speed || "all",
  );
  const [ccResultFilter, setCcResultFilter] = useState<string>(
    restored?.filters?.result || "all",
  );
  const [ccSearch, setCcSearch] = useState(restored?.filters?.search || "");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [arrowsEnabled, setArrowsEnabled] = usePreference(
    "chesslens-arrows-v1",
    true,
    isBoolean,
    setStorageError,
  );
  const [criticalOnly, setCriticalOnly] = usePreference(
    "chesslens-critical-v1",
    false,
    isBoolean,
    setStorageError,
  );
  const [speed, setSpeed] = usePreference<ReplaySpeed>(
    "chesslens-replay-speed-v1",
    "1",
    isReplaySpeed,
    setStorageError,
  );
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const listener = (event: Event) => {
      event.preventDefault();
      setInstall(event as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", listener);
    return () => {
      window.removeEventListener("beforeinstallprompt", listener);
      controller.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!betterMovesOpen || !activeAlternative) return;
    const step = Math.max(
      0,
      Math.min(alternativeStep, activeAlternative.moves.length),
    );
    const path = activeAlternative.moves.slice(0, step);
    const b = new Chess(alternativeRoot);
    let ledger = capturedPieces(game.moves.slice(0, rootPly));
    for (const m of path) ledger = addCapture(ledger, b.move(m.uci));
    setBranch(b.fen());
    setBranchMove(path.at(-1) || null);
    setBranchCaptures(ledger);
    setSelected(null);
  }, [
    betterMovesOpen,
    activeAlternative,
    alternativeStep,
    alternativeRoot,
    game,
    rootPly,
  ]);
  useEffect(() => {
    if (!betterMovesOpen || !variationFens.length || mobileView !== "review")
      return;
    if (running) {
      setVariationStatus("Waiting for game analysis…");
      return;
    }
    const abort = new AbortController();
    const completed: Record<number, Evaluation> = {};
    const config = JSON.stringify(analysisOptions);
    if (variationConfig.current !== config) setVariationEvaluations({});
    variationFens.forEach((fen, i) => {
      if (variationConfig.current === config && variationEvaluations[fen])
        completed[i] = variationEvaluations[fen];
    });
    variationConfig.current = config;
    const timer = setTimeout(() => {
      setVariationStatus(
        "Analysing predicted positions · " + analysisOptions.engine.name,
      );
      void analyse(
        variationFens,
        (i, e) => {
          if (!abort.signal.aborted)
            setVariationEvaluations((prev) => ({
              ...prev,
              [variationFens[i]]: e,
            }));
        },
        abort.signal,
        analysisOptions,
        completed,
      )
        .then(() => {
          if (!abort.signal.aborted)
            setVariationStatus("Predicted positions analysed");
        })
        .catch(() => {
          if (!abort.signal.aborted)
            setVariationStatus(
              "Prediction analysis unavailable. Reopen the variation to retry.",
            );
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [
    betterMovesOpen,
    variationFens,
    running,
    analysisOptions,
    mobileView,
    playRequest,
  ]);
  function selectAlternative(index: number, step: number) {
    setIsPlaying(false);
    setAlternativeIndex(index);
    setAlternativeStep(step);
    setSelected(null);
    touchTick(touchPreferences.haptics);
    playMoveSound(touchPreferences.sounds);
  }
  function navigateReview(next: number) {
    if (betterMovesOpen && activeAlternative) {
      selectAlternative(
        alternativeIndex,
        Math.max(0, Math.min(activeAlternative.moves.length, next)),
      );
    } else navigate(next);
  }
  const navigate = (next: number) => {
    const target = Math.max(0, Math.min(game.moves.length, next));
    if (target !== ply)
      playMoveSound(
        touchPreferences.sounds,
        target === 0 || target === game.moves.length,
      );
    setIsPlaying(false);
    setPly(Math.max(0, Math.min(game.moves.length, next)));
    setBranch(null);
    setBetterMovesOpen(false);
    setBranchCaptures(null);
    setSelected(null);
  };

  const replayLength = betterMovesOpen
    ? (activeAlternative?.moves.length ?? 0)
    : game.moves.length;
  const replayIndex = betterMovesOpen ? alternativeStep : ply;
  useEffect(() => {
    if (!isPlaying) return;
    if (
      document.hidden ||
      mobileView !== "review" ||
      replayIndex >= replayLength
    ) {
      setIsPlaying(false);
      return;
    }
    const pause = () => {
      if (document.hidden) setIsPlaying(false);
    };
    document.addEventListener("visibilitychange", pause);
    const timer = setTimeout(
      () => {
        if (document.hidden) return;
        const next = replayIndex + 1;
        if (betterMovesOpen) setAlternativeStep(next);
        else setPly(next);
        playMoveSound(touchPreferences.sounds, next === replayLength);
        if (next === replayLength) setIsPlaying(false);
      },
      1400 / Number(speed),
    );
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [
    isPlaying,
    mobileView,
    replayIndex,
    replayLength,
    speed,
    betterMovesOpen,
    touchPreferences.sounds,
  ]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (
        mobileView !== "review" ||
        document.querySelector("dialog[open]") ||
        (event.target as HTMLElement).matches("textarea,input,select")
      )
        return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIsPlaying(false);
        navigateReview(betterMovesOpen ? alternativeStep - 1 : ply - 1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIsPlaying(false);
        navigateReview(betterMovesOpen ? alternativeStep + 1 : ply + 1);
      }
      if (
        event.key === " " &&
        (event.target as HTMLElement).tagName !== "BUTTON"
      ) {
        event.preventDefault();
        setIsPlaying(false);
        if (betterMovesOpen || ply < game.moves.length) {
          navigateReview(betterMovesOpen ? alternativeStep + 1 : ply + 1);
        }
      }
      if (event.key === "Home") {
        event.preventDefault();
        setIsPlaying(false);
        navigateReview(0);
      }
      if (event.key === "End") {
        event.preventDefault();
        setIsPlaying(false);
        navigateReview(
          betterMovesOpen
            ? activeAlternative?.moves.length || 0
            : game.moves.length,
        );
      }
      if (event.key === "x" || event.key === "X") {
        setFlipped((f) => !f);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    ply,
    game,
    isPlaying,
    mobileView,
    betterMovesOpen,
    alternativeStep,
    alternativeIndex,
    activeAlternative,
  ]);
  const importPgn = (
    value: string,
    provenance?: {
      sessionType?: PlaySessionType;
      practiceSourceLabel?: string;
    },
    initialPly = 0,
  ) => {
    try {
      const parsed = parseGame(value);
      generation.current++;
      controller.current?.abort();
      setRunning(false);
      setGame(parsed);
      resumePending.current = true;
      setSessionProvenance(provenance ?? {});
      setActivePgn(value);
      setPgn(value);
      setEvaluations({});
      navigate(0);
      setPly(Math.max(0, Math.min(initialPly, parsed.moves.length)));
      setError("");
      setMobileView("review");
      setNotice(`Game loaded · ${parsed.moves.length} moves`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this PGN.");
    }
  };

  const loadChessComUser = async (targetUser?: string, refresh = false) => {
    const user = (targetUser ?? ccUsername).trim();
    if (!user) {
      setCcError("Please enter a Chess.com username.");
      return;
    }
    setCcLoading(true);
    setCcLoadingMsg(`Looking up "${user}" on Chess.com...`);
    setCcError("");
    try {
      const player = await fetchPlayerProfile(user, refresh);

      try {
        localStorage.setItem("chesslens_cc_user", player.username);
      } catch {}

      setCcLoadingMsg("Fetching game archives...");
      const archives = await fetchPlayerArchives(user, refresh);

      if (archives.length === 0) {
        setCcPlayer(player);
        setCcArchives([]);
        setCcSelectedArchive("");
        setCcCacheInfo("");
        setCcGames([]);
        setCcError(`No archived games found for ${player.username}.`);
        return;
      }

      const latestArchive = archives[archives.length - 1];

      setCcLoadingMsg(
        `Loading games from ${formatArchiveLabel(latestArchive)}...`,
      );
      const games = await fetchMonthGames(latestArchive, refresh);
      setCcGames(games);
      setCcPlayer(player);
      setCcUsername(player.username);
      setCcArchives(archives);
      setCcSelectedArchive(latestArchive);
      setCcCacheInfo(cacheLabel(latestArchive));
      saveCached("browser", { player, archives, archive: latestArchive });
    } catch (err) {
      setCcError(
        err instanceof Error ? err.message : "Failed to load from Chess.com.",
      );
    } finally {
      setCcLoading(false);
    }
  };

  const changeArchive = async (archiveUrl: string, refresh = false) => {
    setCcLoading(true);
    setCcLoadingMsg(`Loading games from ${formatArchiveLabel(archiveUrl)}...`);
    setCcError("");
    try {
      const games = await fetchMonthGames(archiveUrl, refresh);
      setCcSelectedArchive(archiveUrl);
      setCcCacheInfo(cacheLabel(archiveUrl));
      setCcGames(games);
      saveCached("browser", {
        player: ccPlayer,
        archives: ccArchives,
        archive: archiveUrl,
      });
    } catch (err) {
      setCcError(
        err instanceof Error
          ? err.message
          : "Failed to load games for this month.",
      );
    } finally {
      setCcLoading(false);
    }
  };

  const downloadAllMonthGames = () => {
    if (!ccGames.length) return;
    const pgnData = ccGames.map((g) => g.pgn).join("\n\n");
    const blob = new Blob([pgnData], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const monthName = formatArchiveLabel(ccSelectedArchive).replace(
      /\s+/g,
      "_",
    );
    a.download = `${ccPlayer?.username || "chesscom"}_${monthName}_games.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectChessComGame = (g: ChessComGame) => {
    setPgn(g.pgn);
    importPgn(g.pgn);
    window.scrollTo({
      top: 0,
      behavior:
        touchPreferences.reducedMotion ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  };

  const copyGamePgn = async (gamePgn: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(gamePgn);
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      // Clipboard write fallback
    }
  };

  const filteredCcGames = ccGames.filter((g) => {
    if (
      ccSpeedFilter !== "all" &&
      g.time_class.toLowerCase() !== ccSpeedFilter
    ) {
      return false;
    }
    if (ccResultFilter !== "all") {
      const res = formatResult(g, ccPlayer?.username || ccUsername);
      if (res.outcome !== ccResultFilter) return false;
    }
    if (ccSearch.trim()) {
      const q = ccSearch.toLowerCase();
      const target = (ccPlayer?.username || ccUsername).toLowerCase();
      const isWhite = g.white.username.toLowerCase() === target;
      const opponent = isWhite
        ? g.black.username.toLowerCase()
        : g.white.username.toLowerCase();
      const eco = (g.eco || "").toLowerCase();
      if (!opponent.includes(q) && !eco.includes(q)) return false;
    }
    return true;
  });
  const [analysisDownload, setAnalysisDownload] = useState("");
  const [analysisRun, setAnalysisRun] = useState({
    startedAt: 0,
    initialCompleted: 0,
  });
  const start = async (force = false) => {
    setAnalysisDownload("");
    resumePending.current = false;
    controller.current?.abort();
    const id = ++generation.current;
    const abort = new AbortController();
    controller.current = abort;
    let reusable =
      !force && sameOptions(resultOptions, analysisOptions) ? evaluations : {};
    const snapshot = {
      ...latestSession.current,
      pgn: activePgn,
      options: analysisOptions,
    };
    let collected: Record<number, Evaluation> = { ...reusable };
    setAnalysisRun({
      startedAt: Date.now(),
      initialCompleted: Object.keys(reusable).length,
    });
    setEvaluations(reusable);
    setResultOptions(analysisOptions);
    setRunning(true);
    setError("");
    try {
      if (!force) {
        try {
          reusable = {
            ...(await loadGameAnalysis(activePgn, analysisOptions)),
            ...reusable,
          };
        } catch {
          setStorageError(
            "Saved analysis could not be read. New analysis will still work.",
          );
        }
      }
      if (abort.signal.aborted || generation.current !== id) return;
      collected = { ...reusable };
      setEvaluations(reusable);
      setAnalysisRun({
        startedAt: Date.now(),
        initialCompleted: Object.keys(reusable).length,
      });
      if (Object.keys(reusable).length === game.fens.length) {
        setNotice("Saved analysis restored · no engine run needed");
        return;
      }
      await analyse(
        game.fens,
        (index, value) => {
          collected[index] = value;
          if (generation.current === id)
            setEvaluations((previous) => ({ ...previous, [index]: value }));
        },
        abort.signal,
        force ? { ...analysisOptions, useCache: false } : analysisOptions,
        reusable,
        (message) => {
          if (generation.current === id) setAnalysisDownload(message);
        },
      );
    } catch (e) {
      if (!abort.signal.aborted && generation.current === id)
        setError(e instanceof Error ? e.message : "Analysis failed.");
    } finally {
      try {
        const finished = {
          ...snapshot,
          ...(latestSession.current.pgn === snapshot.pgn &&
          sameOptions(latestSession.current.options, snapshot.options)
            ? latestSession.current
            : {}),
          options: snapshot.options,
          evaluations: collected,
          updatedAt: Date.now(),
          running: false,
        };
        await cacheGameAnalysis(finished);
        // Commit the analysed game before announcing completion or switching games.
        if (
          finished.pgn.trim() !== demo.trim() &&
          Object.keys(collected).length
        ) {
          await saveGame(finished);
          autoSavedAnalysis.current.set(
            finished.pgn,
            JSON.stringify([finished.options, finished.evaluations]),
          );
        }
      } catch {
        setStorageError(
          "Analysis finished but could not be saved. Check browser storage space.",
        );
      }
      if (generation.current === id) setRunning(false);
    }
  };
  const startRef = useRef(start);
  startRef.current = start;
  const automaticJob = useRef<{
    game: typeof game;
    options: AnalysisOptions;
  } | null>(
    restored && compatible && !restored.running
      ? { game, options: analysisOptions }
      : null,
  );
  useEffect(() => {
    if (
      mobileView !== "review" ||
      (automaticJob.current?.game === game &&
        automaticJob.current.options === analysisOptions)
    )
      return;
    const timer = setTimeout(() => {
      automaticJob.current = { game, options: analysisOptions };
      void startRef.current();
    }, 0);
    return () => clearTimeout(timer);
  }, [game, analysisOptions, mobileView, playRequest]);
  const session: ReviewSession = {
    version: 1,
    pgn: activePgn,
    ply,
    flipped,
    view: mobileView === "coach" ? "review" : mobileView,
    source: gameSource,
    options: analysisOptions,
    evaluations,
    running: running || resumePending.current,
    updatedAt: Date.now(),
    filters: { speed: ccSpeedFilter, result: ccResultFilter, search: ccSearch },
    branch,
    branchMove,
    branchCaptures,
    betterMovesOpen,
    ...(sessionProvenance.sessionType
      ? { sessionType: sessionProvenance.sessionType }
      : {}),
    ...(sessionProvenance.practiceSourceLabel
      ? { practiceSourceLabel: sessionProvenance.practiceSourceLabel }
      : {}),
    alternativeCursor:
      betterMovesOpen && activeAlternative
        ? { best: activeAlternative.best, step: alternativeStep }
        : undefined,
  };
  const latestSession = useRef(session);
  latestSession.current = session;
  const autoSavedAnalysis = useRef(new Map<string, string>());
  const persist = () => {
    const value = latestSession.current;
    try {
      checkpoint(value);
    } catch {
      setStorageError(
        "The recovery checkpoint could not be saved. Browser storage may be full.",
      );
    }
    void persistReview(value)
      .then(async () => {
        const signature = JSON.stringify([value.options, value.evaluations]);
        if (
          value.pgn.trim() !== demo.trim() &&
          Object.keys(value.evaluations).length > 0 &&
          autoSavedAnalysis.current.get(value.pgn) !== signature
        ) {
          await saveGame(value);
          autoSavedAnalysis.current.set(value.pgn, signature);
        } else await updateSavedGame(value);
      })
      .catch(() =>
        setStorageError(
          "Could not save review progress. Export your PGN before closing this page.",
        ),
      );
  };
  useEffect(() => {
    const timer = setTimeout(persist, 200);
    return () => clearTimeout(timer);
  }, [
    activePgn,
    ply,
    flipped,
    mobileView,
    gameSource,
    analysisOptions,
    evaluations,
    running,
    branch,
    branchMove,
    betterMovesOpen,
    alternativeIndex,
    alternativeStep,
    ccSpeedFilter,
    ccResultFilter,
    ccSearch,
  ]);
  useEffect(() => {
    persist();
  }, [activePgn]);
  useEffect(() => {
    const save = () => persist();
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, []);
  const openSavedReview = (saved: ReviewSession) => {
    generation.current++;
    controller.current?.abort();
    setRunning(false);
    setIsPlaying(false);
    const parsed = parseGame(saved.pgn);
    const reuse = sameOptions(saved.options, analysisOptions);
    resumePending.current = saved.running || !reuse;
    automaticJob.current =
      reuse && !saved.running
        ? { game: parsed, options: analysisOptions }
        : null;
    setGame(parsed);
    setSessionProvenance({
      sessionType: saved.sessionType,
      practiceSourceLabel: saved.practiceSourceLabel,
    });
    setActivePgn(saved.pgn);
    setGameSource(saved.source);
    setPgn(saved.pgn);
    setPly(saved.ply);
    setFlipped(saved.flipped);
    setEvaluations(reuse ? saved.evaluations : {});
    setResultOptions(analysisOptions);
    const restoredLine = restoredAlternative(
      parsed.fens[Math.max(0, saved.ply - 1)],
      saved.evaluations[Math.max(0, saved.ply - 1)],
      saved.branch,
      saved.alternativeCursor,
    );
    setAlternativeIndex(restoredLine.index);
    setAlternativeStep(restoredLine.step);
    setBranch(saved.branch);
    setBranchMove(saved.branchMove);
    setBranchCaptures(saved.branchCaptures);
    setBetterMovesOpen(saved.betterMovesOpen);
    setSelected(null);
    setError("");
    setMobileView("review");
  };
  async function reviewStudyGame(value: string, position: number) {
    if (playLocked) return;
    const parsed = parseGame(value);
    const target = Math.max(0, Math.min(position, parsed.moves.length));
    if (value === activePgn) {
      navigate(target);
      selectMobileView("review");
      return;
    }
    const saved = await getSavedGame(canonicalPgn(value)).catch(
      () => undefined,
    );
    if (!saved) {
      setGameSource("pgn");
      importPgn(value, undefined, target);
      return;
    }
    openSavedReview({
      ...saved.session,
      ply: target,
      running:
        saved.session.running ||
        Object.keys(saved.session.evaluations).length < parsed.fens.length,
      branch: null,
      branchMove: null,
      branchCaptures: null,
      betterMovesOpen: false,
      alternativeCursor: undefined,
    });
  }
  const current = evaluations[ply],
    previous = evaluations[ply - 1];
  const move = game.moves[ply - 1];
  const previousFrame = useRef({ ply, game, branch, flipped });
  useLayoutEffect(() => {
    const old = previousFrame.current;
    previousFrame.current = { ply, game, branch, flipped };
    if (
      old.game !== game ||
      old.branch ||
      branch ||
      old.flipped !== flipped ||
      Math.abs(old.ply - ply) !== 1 ||
      touchPreferences.reducedMotion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const forward = ply > old.ply,
      moved = game.moves[forward ? ply - 1 : old.ply - 1];
    if (!moved) return;
    const pairs: string[][] = [
      [forward ? moved.from : moved.to, forward ? moved.to : moved.from],
    ];
    if (moved.flags.includes("k") || moved.flags.includes("q")) {
      const rank = moved.from[1],
        kingSide = moved.flags.includes("k");
      const a = (kingSide ? "h" : "a") + rank,
        b = (kingSide ? "f" : "d") + rank;
      pairs.push(forward ? [a, b] : [b, a]);
    }
    const animations: Animation[] = [];
    for (const [from, to] of pairs) {
      const source = document.querySelector<HTMLElement>(
          '[data-square="' + from + '"]',
        ),
        target = document.querySelector<HTMLElement>(
          '[data-square="' + to + '"] .piece',
        );
      if (!source || !target) continue;
      const a = source.getBoundingClientRect(),
        b = target.parentElement!.getBoundingClientRect();
      animations.push(
        target.animate(
          [
            {
              transform:
                "translate(" + (a.x - b.x) + "px," + (a.y - b.y) + "px)",
            },
            { transform: "translate(0,0)" },
          ],
          {
            duration:
              document
                .querySelector(".app")
                ?.getAttribute("data-replay-scrubbing") === "true"
                ? 180
                : 420,
            easing: "cubic-bezier(.22,.7,.25,1)",
          },
        ),
      );
    }
    return () => animations.forEach((a) => a.cancel());
  }, [ply, game, branch, flipped, touchPreferences.reducedMotion]);
  useEffect(() => {
    const pane = document.querySelector<HTMLElement>(".review-content");
    const selectedMove = pane?.querySelector<HTMLElement>(
      ".moves button.current",
    );
    if (!pane) return;
    if (betterMovesOpen) {
      pane.scrollTop = 0;
      return;
    }
    if (!selectedMove) {
      pane.scrollTop = 0;
      return;
    }
    const row = selectedMove.getBoundingClientRect(),
      area = pane.getBoundingClientRect();
    return scrollReviewPane(pane, {
      top:
        pane.scrollTop +
        row.top -
        area.top -
        (pane.clientHeight - row.height) / 2,
      behavior:
        touchPreferences.reducedMotion ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
    });
  }, [
    ply,
    betterMovesOpen,
    criticalOnly,
    categoryFilter,
    mobileView,
    touchPreferences.reducedMotion,
  ]);
  useEffect(() => {
    if (!betterMovesOpen) return;
    const pane = document.querySelector<HTMLElement>(".review-content");
    const chip = pane?.querySelector<HTMLElement>(
      '.pv-chip[aria-current="step"]',
    );
    if (!pane || !chip) return;
    const rect = chip.getBoundingClientRect(),
      area = pane.getBoundingClientRect();
    if (rect.top < area.top || rect.bottom > area.bottom)
      return scrollReviewPane(pane, {
        top: pane.scrollTop + rect.top - area.top - pane.clientHeight / 2,
        behavior: touchPreferences.reducedMotion ? "instant" : "smooth",
      });
  }, [
    betterMovesOpen,
    alternativeIndex,
    alternativeStep,
    touchPreferences.reducedMotion,
  ]);
  useEffect(() => {
    if (mobileView !== "play" || playRequest) return;
    let live = true;
    listPlaySessions()
      .then((sessions) => {
        if (!live) return;
        let previous: string | null = null;
        try {
          previous = sessionStorage.getItem("chesslens-active-play");
        } catch {}
        const unfinished = sessions.filter((s) => s.status === "in-progress");
        const active =
          unfinished.find((s) => s.id === previous) || unfinished[0];
        setPlayRequest(
          previous !== "setup" && active
            ? { session: active, automatic: true }
            : { fen: DEFAULT_POSITION },
        );
      })
      .catch(() => {
        if (live) {
          setStorageError(
            "Could not load played games. Check browser storage before starting a game.",
          );
          setPlayRequest({ fen: DEFAULT_POSITION });
        }
      });
    return () => {
      live = false;
    };
  }, [mobileView, playRequest]);
  function openPlay(request: PlayRequest) {
    if (playLocked) return;
    setBoardFocused(false);
    controller.current?.abort();
    generation.current++;
    resumePending.current = false;
    setRunning(false);
    setIsPlaying(false);
    setPlayInstance((value) => value + 1);
    setPlayRequest(request);
    setMobileView("play");
  }
  function openGamesLibrary() {
    try {
      localStorage.setItem(
        "chesslens-games-section",
        JSON.stringify("library"),
      );
    } catch {}
    setMobileView("games");
  }
  function openMasterOpenings() {
    if (playLocked) return;
    setLearnTab("openings");
    selectMobileView("learn");
  }
  async function returnToPracticeSource(source?: PlayPracticeSource) {
    if (playLocked) return;
    if (!source) {
      openMasterOpenings();
      return;
    }
    if (source.kind === "review") {
      if (activePgn === source.pgn) {
        const targetPly = Math.max(0, Math.min(game.moves.length, source.ply));
        const targetBranch = source.branch ?? null;
        const targetBetter = !!source.betterMovesOpen;
        if (
          ply !== targetPly ||
          branch !== targetBranch ||
          betterMovesOpen !== targetBetter
        ) {
          setPly(targetPly);
          const restoredLine = restoredAlternative(
            game.fens[Math.max(0, targetPly - 1)],
            evaluations[Math.max(0, targetPly - 1)],
            targetBranch,
            source.alternativeCursor,
          );
          setAlternativeIndex(restoredLine.index);
          setAlternativeStep(restoredLine.step);
          setBranch(targetBranch);
          setBranchMove(null);
          setBranchCaptures(null);
          setBetterMovesOpen(targetBetter);
        }
        selectMobileView("review");
        return;
      }
      let parsed: ReturnType<typeof parseGame> | null = null;
      try {
        parsed = parseGame(source.pgn);
      } catch {
        parsed = null;
      }
      if (!parsed) {
        selectMobileView("review");
        setNotice(
          "The source review position could not be read. Opened Review.",
        );
        return;
      }
      const saved = await getSavedGame(canonicalPgn(source.pgn)).catch(
        () => null,
      );
      if (saved) {
        const clampedPly = Math.max(
          0,
          Math.min(parsed.moves.length, source.ply),
        );
        openSavedReview({
          ...saved.session,
          ply: clampedPly,
          branch: source.branch ?? null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: !!source.betterMovesOpen,
          alternativeCursor: source.alternativeCursor,
        });
        return;
      }
      if (source.pgn.trim() === demo.trim()) {
        const clampedPly = Math.max(
          0,
          Math.min(parsed.moves.length, source.ply),
        );
        openSavedReview({
          ...latestSession.current,
          pgn: source.pgn,
          source: "pgn",
          evaluations: {},
          ply: clampedPly,
          branch: source.branch ?? null,
          branchMove: null,
          branchCaptures: null,
          betterMovesOpen: !!source.betterMovesOpen,
          alternativeCursor: source.alternativeCursor,
          sessionType: undefined,
          practiceSourceLabel: undefined,
        });
        return;
      }
      selectMobileView("review");
      setNotice("The source game is no longer saved. Opened Review.");
      return;
    }
    if (source.kind === "opening") {
      const exists = masterOpenings.some((o) => o.id === source.openingId);
      setSelectedOpening(exists ? source.openingId : undefined);
      setLearnTab("openings");
    } else if (source.kind === "championship") {
      setLearnTab("championship");
    } else if (source.kind === "middlegame") {
      setLearnTab("middlegames");
    } else if (source.kind === "endgame") {
      setLearnTab(timedAssessmentTrack(source) ? "scorecard" : "endgames");
    } else if (source.kind === "coach") {
      if (source.pgn !== activePgn && source.pgn !== coachPosition?.pgn) {
        try {
          const parsed = parseGame(source.pgn);
          const saved = await getSavedGame(canonicalPgn(source.pgn)).catch(
            () => null,
          );
          openSavedReview({
            ...session,
            ...saved?.session,
            pgn: source.pgn,
            ply: Math.max(1, Math.min(source.ply, parsed.moves.length)),
            branch: null,
            branchMove: null,
            branchCaptures: null,
            betterMovesOpen: false,
            alternativeCursor: undefined,
            evaluations: saved?.session.evaluations || {},
            running: false,
          });
          setCoachPosition(null);
        } catch {
          selectMobileView("review");
          setNotice("The source move could not be reopened.");
          return;
        }
      } else if (source.pgn === activePgn) setCoachPosition(null);
      setLearnTab("coach");
    } else {
      setLearnTab("practice");
    }
    setLearnRestore({ nonce: Date.now() + Math.random(), source });
    selectMobileView(source.kind === "coach" ? "coach" : "learn");
  }
  const uci = (index: number) => {
    const m = game.moves[index];
    return m.from + m.to + (m.promotion || "");
  };
  const grade = (index: number) =>
    evaluations[index] && evaluations[index + 1]
      ? classify(
          evaluations[index],
          evaluations[index + 1],
          uci(index),
          game.moves[index].color === "w",
          { move: game.moves[index], previous: evaluations[index - 1] },
        )
      : null;
  const displayedEvaluation = betterMovesOpen
    ? variationAfter
    : branch
      ? undefined
      : current;
  const score =
    displayedEvaluation?.mate !== undefined
      ? `M${displayedEvaluation.mate}`
      : displayedEvaluation
        ? `${displayedEvaluation.cp >= 0 ? "+" : ""}${(displayedEvaluation.cp / 100).toFixed(2)}`
        : "—";
  const displayedMove = branch ? branchMove : move;
  const board = new Chess(branch || game.fens[ply]);
  const material = materialCount(board);
  const displayedCaptures =
    branch && branchCaptures
      ? branchCaptures
      : capturedPieces(game.moves.slice(0, ply));
  const legalMoves = selected
    ? board.moves({ square: selected, verbose: true })
    : [];
  const legal = legalMoves.map((m) => m.to);
  const clickSquare = (square: Square) => {
    if (selected && legal.includes(square)) {
      const m = board.move({
        from: selected,
        to: square,
        promotion: promotionChoice,
      });
      if (m) {
        setBetterMovesOpen(false);
        setLastExploredMove(m);
        setBranch(board.fen());
        setBranchMove({ from: m.from, to: m.to });
        setBranchCaptures(addCapture(displayedCaptures, m));
      }
      setSelected(null);
    } else {
      setPromotionChoice("q");
      setSelected(board.get(square)?.color === board.turn() ? square : null);
    }
  };
  const analysed = Object.keys(evaluations).length,
    complete = analysed === game.fens.length;
  const initialBlack = game.moves[0]?.color === "b" ? 1 : 0;
  const whiteName =
    game.headers.White && game.headers.White !== "?"
      ? game.headers.White
      : "White";
  const blackName =
    game.headers.Black && game.headers.Black !== "?"
      ? game.headers.Black
      : "Black";
  const playerAccuracy = (color: string) =>
    accuracy(
      game.moves.flatMap((m, i) =>
        m.color === color && evaluations[i] && evaluations[i + 1]
          ? [
              expectedPointLoss(
                evaluations[i],
                evaluations[i + 1],
                color === "w",
                uci(i),
              ),
            ]
          : [],
      ),
    );

  const bestSan = () => {
    if (!current?.best || current.best === "(none)") return "No legal moves";
    try {
      const b = new Chess(branch || game.fens[ply]);
      const m = b.move({
        from: current.best.slice(0, 2),
        to: current.best.slice(2, 4),
        promotion: current.best[4],
      });
      return m?.san || current.best;
    } catch {
      return current.best;
    }
  };

  const seekMistake = (direction: 1 | -1) => {
    const startIdx = direction === 1 ? ply : ply - 2;
    for (let i = startIdx; i >= 0 && i < game.moves.length; i += direction) {
      const g = grade(i);
      if (isCriticalGrade(g)) {
        navigate(i + 1);
        return;
      }
    }
  };

  const allGrades = React.useMemo(() => {
    const res: Record<number, Grade | null> = {};
    for (let i = 0; i < game.moves.length; i++) {
      res[i] = grade(i);
    }
    return res;
  }, [evaluations, game]);

  const currentGrade = ply > 0 ? grade(ply - 1) : null;
  const activeCategory =
    categoryFilter?.pgn === activePgn ? categoryFilter : null;
  const matchesCategory = (index: number) =>
    !activeCategory ||
    (game.moves[index]?.color === activeCategory.color &&
      allGrades[index] === activeCategory.grade);
  const categoryName = (color: "w" | "b", label: Grade) =>
    `${color === "w" ? "White" : "Black"} · ${label}`;
  const tacticalDesc = describeEvaluation(
    previous,
    current,
    currentGrade,
    move?.color === "w",
  );

  const pvMoves = React.useMemo(() => {
    if (!current?.pv?.length || branch) return [];
    return pvToSan(game.fens[ply], current.pv.slice(0, 6));
  }, [current, ply, branch, game.fens]);
  const replayNavigation = (
    <ReplayNavigation
      ply={betterMovesOpen ? alternativeStep : ply}
      moves={
        betterMovesOpen
          ? activeAlternative?.moves.map((m) => m.san) || []
          : game.moves.map((m) => m.san)
      }
      variationLabel={
        betterMovesOpen
          ? `Variation ${alternativeIndex + 1}/${alternativeLines.length} · ${alternativeStep}/${activeAlternative?.moves.length || 0}`
          : undefined
      }
      branch={!!branch}
      playing={isPlaying}
      speed={speed}
      onSpeed={setSpeed}
      arrows={arrowsEnabled}
      running={running}
      complete={complete}
      focused={boardFocused}
      onFocus={() => setBoardFocused(!boardFocused)}
      sounds={touchPreferences.sounds}
      haptics={touchPreferences.haptics}
      onInsights={() => selectMobileView("insights")}
      explainAvailable={
        betterMovesOpen
          ? alternativeStep > 0
          : branch
            ? lastExploredMove?.after === branch
            : ply > 0
      }
      onLearn={() => {
        let position: ReviewSession | null = null;
        if (betterMovesOpen && activeAlternative) {
          const line = new Chess(alternativeRoot);
          const scores: Record<number, Evaluation> = {};
          variationFens.slice(0, alternativeStep + 1).forEach((fen, step) => {
            const score =
              variationEvaluations[fen] ||
              (step === 0 ? alternativeEvaluation : undefined);
            if (score) scores[step] = score;
            if (step) line.move(activeAlternative.moves[step - 1].uci);
          });
          position = {
            ...session,
            pgn: line.pgn(),
            ply: alternativeStep,
            evaluations: scores,
          };
        } else if (branch && lastExploredMove?.after === branch) {
          const line = new Chess(lastExploredMove.before);
          line.move(lastExploredMove.san);
          position = { ...session, pgn: line.pgn(), ply: 1, evaluations: {} };
        }
        setCoachPosition(position);
        setLearnRestore(null);
        setLearnTab("coach");
        selectMobileView("coach");
      }}
      onPractice={() => {
        const handoffFen = betterMovesOpen
          ? variationFen || alternativeRoot
          : branch || game.fens[ply];
        const lastMainMove = ply > 0 ? game.moves[ply - 1] : undefined;
        const stepText =
          betterMovesOpen && variationMove
            ? `variation after ${variationMove.san}`
            : branch
              ? `explored branch at ply ${ply}`
              : lastMainMove
                ? `after ${Math.ceil(ply / 2)}${lastMainMove.color === "w" ? "." : "…"} ${lastMainMove.san}`
                : "Starting position";
        const hasMainlineContinuity = !betterMovesOpen && !branch && ply > 0;
        const user = rememberedUsername().trim().toLowerCase();
        const preferredSide = user
          ? whiteName.toLowerCase() === user
            ? ("w" as const)
            : blackName.toLowerCase() === user
              ? ("b" as const)
              : undefined
          : undefined;
        openPlay({
          fen: handoffFen,
          sessionType: "position-practice",
          preferredSide,
          source: { pgn: activePgn, ply },
          priorFen: hasMainlineContinuity ? game.fens[0] : undefined,
          priorMoves: hasMainlineContinuity
            ? game.moves.slice(0, ply).map((_, i) => uci(i))
            : undefined,
          practiceSource: {
            kind: "review",
            label: `${whiteName} vs ${blackName} · ${stepText}`,
            pgn: activePgn,
            ply,
            branch: betterMovesOpen ? variationFen || alternativeRoot : branch,
            betterMovesOpen,
            alternativeCursor:
              betterMovesOpen && activeAlternative
                ? { best: activeAlternative.best, step: alternativeStep }
                : undefined,
          },
        });
      }}
      onDetails={() => {
        setIsPlaying(false);
        setDetailsOpen(true);
      }}
      onNavigate={navigateReview}
      onReturn={() => navigate(ply)}
      onFlip={() => setFlipped(!flipped)}
      onArrows={() => setArrowsEnabled(!arrowsEnabled)}
      onPlay={() => {
        if (!isPlaying && replayIndex >= replayLength) {
          if (betterMovesOpen) setAlternativeStep(0);
          else setPly(0);
        }
        if (betterMovesOpen) {
          setIsPlaying(!isPlaying);
          return;
        }
        setBranch(null);
        setBetterMovesOpen(false);
        setBranchCaptures(null);
        setSelected(null);
        setIsPlaying(!isPlaying);
      }}
      betterAvailable={alternativeLines.length > 0}
      betterOpen={betterMovesOpen}
      onBetter={() => {
        setIsPlaying(false);
        selectAlternative(
          betterMovesOpen
            ? (alternativeIndex + 1) % alternativeLines.length
            : 0,
          1,
        );
        setBetterMovesOpen(true);
      }}
      onSeek={seekMistake}
      onAnalyse={
        running ? () => controller.current?.abort() : () => start(complete)
      }
    />
  );
  return (
    <div
      className={`app review-layout ${touchPreferences.reducedMotion ? "reduce-motion" : ""}`}
      data-current-ply={ply}
      data-alternatives={betterMovesOpen}
      data-mobile-view={mobileView}
      data-chrome-hidden={chromeHidden || undefined}
      data-app-theme={appAppearance.theme}
      data-theme-mode={themeMode(appAppearance.theme)}
      data-solid-surfaces={appAppearance.solid}
      data-games-source={gameSource}
      data-board-theme={boardPreferences.theme}
    >
      <PageScrollFeedback view={mobileView} />
      <header inert={chromeHidden}>
        <a className="brand" href="./">
          <span
            className="brand-icon"
            style={
              {
                "--brand-icon-url": `url("${brandKnightUrl}")`,
              } as React.CSSProperties
            }
          >
            <span className="brand-glyph-legacy">◈</span>
            <span className="brand-glyph-stitch" aria-hidden="true" />
          </span>{" "}
          ChessLens <small>BETA</small>
        </a>
        <div className="header-right">
          <span className="local">● Browser-local analysis</span>
          {install && (
            <button
              onClick={() => {
                install.prompt();
                setInstall(null);
              }}
            >
              Install app
            </button>
          )}
        </div>
      </header>
      <main id="main-content">
        {playRequest && (
          <div hidden={mobileView !== "play"}>
            <PlayGame
              key={playInstance}
              onSessionChange={setActivePlay}
              onSafetyChange={setPlayLocked}
              request={playRequest}
              active={mobileView === "play"}
              onClose={() => {
                setPlayRequest(null);
                openGamesLibrary();
              }}
              onSetup={() => {
                try {
                  sessionStorage.setItem("chesslens-active-play", "setup");
                } catch {}
                setActivePlay(null);
                setPlayInstance((value) => value + 1);
                setPlayRequest({ fen: DEFAULT_POSITION });
              }}
              onReturnSource={(source) => void returnToPracticeSource(source)}
              onOpenings={openMasterOpenings}
              onReview={(value, meta) => {
                setPlayRequest(null);
                importPgn(value, meta);
              }}
            />
          </div>
        )}

        {mobileView === "more" && (
          <MoreNavigation onSelect={selectMobileView} />
        )}
        {notice && (
          <div className="mobile-toast" role="status">
            {notice}
          </div>
        )}
        {running &&
          !["review", "coach", "insights", "learn"].includes(mobileView) && (
            <button
              className="mobile-analysis-status"
              onClick={() => selectMobileView("review")}
            >
              Analysis running · {Object.keys(evaluations).length}/
              {game.fens.length} positions <span>Open review →</span>
            </button>
          )}
        {mobileView === "settings" && portrait && (
          <>
            <LearnHeading
              title="Settings"
              back="Back to More"
              onBack={returnToMore}
            />
            <select
              className="settings-index"
              aria-label="Jump to settings section"
              value=""
              onChange={(e) => {
                const target = document.querySelector<HTMLElement>(
                  e.currentTarget.value,
                );
                if (!target) return;
                if (target instanceof HTMLDetailsElement) target.open = true;
                const focus =
                  target.querySelector<HTMLElement>(
                    "summary,h2,button,select",
                  ) ?? target;
                if (!focus.matches("summary,button,select"))
                  focus.tabIndex = -1;
                focus.focus({ preventScroll: true });
                target.scrollIntoView({ block: "start", behavior: "instant" });
              }}
            >
              <option value="" disabled>
                Jump to a setting…
              </option>
              <option value=".app-appearance">App appearance</option>
              <option value=".sync-settings">Latest game sync</option>
              <option value=".board-appearance">Board &amp; pieces</option>
              <option value=".engine-settings-page .engine-settings">
                Engine &amp; analysis
              </option>
              <option value=".touch-settings">Touch &amp; display</option>
              <option value=".device-preferences">Device storage</option>
              <option value='[aria-label="Job manager"]'>Job manager</option>
              <option value='[aria-label="Storage management"]'>
                Storage management
              </option>
              <option value=".backup-settings">Backup &amp; restore</option>
            </select>
          </>
        )}
        {mobileView === "settings" && !portrait && (
          <div className="intro">
            <div>
              <p className="eyebrow">YOUR GAME. A CLEARER PICTURE.</p>
              <h1>Settings</h1>
            </div>
          </div>
        )}
        {mobileView === "settings" && (
          <AppAppearanceSettings
            value={appAppearance}
            onChange={setAppAppearance}
          />
        )}
        <div className="workspace">
          <section
            className={`board-section ${boardFocused ? "board-focused" : ""}`}
            aria-label="Game board"
            role={boardFocused ? "dialog" : undefined}
            aria-modal={boardFocused || undefined}
          >
            <button
              className="focus-exit"
              onClick={() => setBoardFocused(false)}
            >
              Exit focus view
            </button>
            <div className="player">
              <span className="avatar">{flipped ? "♔" : "♚"}</span>
              <div className="player-identity">
                <strong>
                  {flipped ? whiteName : blackName}
                  <GameWinner
                    result={game.headers.Result}
                    side={flipped ? "w" : "b"}
                  />
                </strong>
                <small>{flipped ? "White pieces" : "Black pieces"}</small>
                <CapturedMaterial
                  color={flipped ? "w" : "b"}
                  captures={displayedCaptures[flipped ? "w" : "b"]}
                  advantage={material.advantage[flipped ? "w" : "b"]}
                  partial={game.headers.SetUp === "1"}
                />
              </div>
            </div>
            {legalMoves.some((m) => m.promotion) && (
              <label className="study-promotion">
                Promote to
                <select
                  aria-label="Review promotion piece"
                  value={promotionChoice}
                  onChange={(e) => setPromotionChoice(e.target.value)}
                >
                  <option value="q">Queen</option>
                  <option value="r">Rook</option>
                  <option value="b">Bishop</option>
                  <option value="n">Knight</option>
                </select>
              </label>
            )}
            <div className="board-wrap">
              <div
                className="eval-bar"
                aria-label={`White evaluation ${score}`}
              >
                <div
                  style={{
                    height: `${displayedEvaluation ? 50 + 45 * Math.tanh(displayedEvaluation.cp / 400) : 50}%`,
                  }}
                />
              </div>
              <div className="board-container">
                <BoardArrows
                  bestMoveUci={
                    betterMovesOpen
                      ? activeAlternative?.moves[alternativeStep]?.uci
                      : current?.best
                  }
                  playedMoveUci={
                    branch ? undefined : move ? uci(ply - 1) : undefined
                  }
                  grade={currentGrade}
                  flipped={flipped}
                  enabled={arrowsEnabled && (!branch || betterMovesOpen)}
                />
                <div className="board">
                  {Array.from({ length: 64 }, (_, i) => {
                    const row = Math.floor(i / 8),
                      col = i % 8;
                    const file = flipped ? 7 - col : col,
                      rank = flipped ? row + 1 : 8 - row;
                    const square = ("abcdefgh"[file] + rank) as Square;
                    const piece = board.get(square);
                    return (
                      <button
                        key={square}
                        data-square={square}
                        className={`square ${isDarkSquare(square) ? "dark" : "light"} ${displayedMove?.from === square || displayedMove?.to === square ? "last" : ""} ${selected === square ? "selected" : ""} ${displayedMove?.from === square ? "move-origin" : ""} ${displayedMove?.to === square ? "move-destination" : ""}`}
                        onClick={() => clickSquare(square)}
                        aria-label={`${square}${piece ? ` ${piece.color === "w" ? "White" : "Black"} ${piece.type}` : ""}`}
                        aria-pressed={selected === square}
                      >
                        {piece && (
                          <span className={`piece ${piece.color}`}>
                            <ChessPiece
                              type={piece.type}
                              color={piece.color}
                              finish={boardPreferences.pieceFinish}
                              design={boardPreferences.pieceDesign}
                            />
                          </span>
                        )}
                        {betterMovesOpen &&
                          variationMove?.to === square &&
                          variationGrade &&
                          boardPreferences.badges && (
                            <BoardMoveBadge
                              grade={variationGrade}
                              accuracy={variationAccuracy}
                            />
                          )}
                        {!branch &&
                          move?.to === square &&
                          currentGrade &&
                          boardPreferences.badges && (
                            <BoardMoveBadge
                              grade={currentGrade}
                              accuracy={moveAccuracy(
                                previous,
                                current,
                                move.color === "w",
                                uci(ply - 1),
                              )}
                            />
                          )}
                        {legal.includes(square) && <span className="legal" />}
                        {col === 0 && <small className="rank">{rank}</small>}
                        {row === 7 && (
                          <small className="file">{"abcdefgh"[file]}</small>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="player">
              <span className="avatar">{flipped ? "♚" : "♔"}</span>
              <div className="player-identity">
                <strong>
                  {flipped ? blackName : whiteName}
                  <GameWinner
                    result={game.headers.Result}
                    side={flipped ? "b" : "w"}
                  />
                </strong>
                <small>{flipped ? "Black pieces" : "White pieces"}</small>
                <CapturedMaterial
                  color={flipped ? "b" : "w"}
                  captures={displayedCaptures[flipped ? "b" : "w"]}
                  advantage={material.advantage[flipped ? "b" : "w"]}
                  partial={game.headers.SetUp === "1"}
                />
              </div>
            </div>
            <div className="board-analysis">
              {" "}
              <div className="board-analysis-status">
                <span className="sr-only" role="status">
                  {running
                    ? `Analysing · ${analysed}/${game.fens.length}`
                    : complete
                      ? "Analysis complete"
                      : analysed
                        ? "Analysis stopped · partial results"
                        : error
                          ? "Analysis unavailable"
                          : automaticJob.current?.game === game
                            ? "Analysis stopped"
                            : "Preparing analysis…"}
                </span>
                {running && (
                  <button
                    aria-label="Stop analysis"
                    title="Stop analysis"
                    onClick={() => controller.current?.abort()}
                  >
                    ■
                  </button>
                )}
              </div>
              <div
                className={`progress board-analysis-progress ${running ? "" : "sr-only"}`}
                role="progressbar"
                aria-label="Analysis progress"
                aria-valuenow={analysed}
                aria-valuemin={0}
                aria-valuemax={game.fens.length}
              >
                <div
                  style={{ width: `${(100 * analysed) / game.fens.length}%` }}
                />
              </div>
            </div>
            {boardFocused && replayNavigation}
            <p className="board-hint">
              Use ← → to replay. Select a piece to explore legal moves.
            </p>
          </section>
          <aside className="unified-review" aria-label="Move review">
            <div className="review-toolbar">
              {running && (
                <AnalysisStatus
                  options={resultOptions}
                  completed={analysed}
                  total={game.fens.length}
                  download={analysisDownload}
                  {...analysisRun}
                />
              )}
              {!boardFocused && replayNavigation}
              {branch && (
                <div className="variation-strip">
                  <div className="variation-label" role="status">
                    <div className="variation-heading">
                      <span>Alternative preview</span>
                      {betterMovesOpen && (
                        <small>
                          Move {alternativeStep}/
                          {activeAlternative?.moves.length || 0}
                        </small>
                      )}
                    </div>
                    {betterMovesOpen && (
                      <>
                        <div className="variation-metrics">
                          <strong>
                            {variationMove?.san || "Starting position"}
                          </strong>
                          {variationAccuracy !== null && variationGrade && (
                            <span className="variation-grade">
                              <MoveGradeIcon grade={variationGrade} />
                              <span className="sr-only">
                                {variationGrade} · Accuracy{" "}
                              </span>
                              {variationAccuracy}%
                            </span>
                          )}
                          {variationAfter && (
                            <small title="White evaluation and search depth">
                              {variationAfter.mate !== undefined
                                ? `M${variationAfter.mate}`
                                : (variationAfter.cp / 100).toFixed(2)}{" "}
                              · D{variationAfter.depth}
                            </small>
                          )}
                        </div>
                        {variationStatus &&
                          variationStatus !==
                            "Predicted positions analysed" && (
                            <small>{variationStatus}</small>
                          )}
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className="return-game"
                    aria-label="Return to game"
                    title="Return to game"
                    onClick={() => navigate(ply)}
                  >
                    <GameIcon name="undo" />
                  </button>
                </div>
              )}
              {error && (
                <p className="review-error" role="alert">
                  {error}
                </p>
              )}
            </div>
            <div
              className={`review-body ${betterMovesOpen ? "show-alternatives" : "show-moves"}`}
            >
              <div
                className="review-content"
                tabIndex={0}
                aria-label="Review content"
              >
                {betterMovesOpen ? (
                  <div className="evaluation alternatives-view">
                    {" "}
                    <BetterMoves
                      open={betterMovesOpen}
                      evaluation={alternativeEvaluation}
                      fen={alternativeRoot}
                      played={move?.san}
                      active={alternativeIndex}
                      step={alternativeStep}
                      evaluations={variationEvaluations}
                      onSelect={selectAlternative}
                    />{" "}
                  </div>
                ) : (
                  <>
                    {" "}
                    <section className="panel review">
                      <div className="tabs move-list-heading">
                        <h2>Moves</h2>
                        <button
                          type="button"
                          className={`filter-critical-toggle ${criticalOnly && !activeCategory ? "active" : ""}`}
                          onClick={() => {
                            setCriticalOnly(
                              activeCategory ? true : !criticalOnly,
                            );
                            setCategoryFilter(null);
                          }}
                          aria-pressed={criticalOnly && !activeCategory}
                        >
                          Critical only
                        </button>
                        <span>{game.headers.Result || "*"}</span>
                      </div>
                      {activeCategory && (
                        <div className="review-category-filter">
                          <span>
                            Showing{" "}
                            {categoryName(
                              activeCategory.color,
                              activeCategory.grade,
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter(null);
                              setCriticalOnly(false);
                            }}
                          >
                            Show all moves
                          </button>
                        </div>
                      )}

                      <>
                        {activeCategory &&
                          !game.moves.some((_, i) => matchesCategory(i)) && (
                            <p className="review-empty">
                              No matching moves in the current analysis.
                            </p>
                          )}
                        {!activeCategory &&
                          criticalOnly &&
                          !game.moves.some((_, i) =>
                            isCriticalGrade(grade(i)),
                          ) && (
                            <p className="review-empty">
                              {complete
                                ? "No critical moves in this game."
                                : "No critical moves found yet. Analysis results appear here as they arrive."}
                            </p>
                          )}
                        <div className="moves">
                          {Array.from(
                            {
                              length: Math.ceil(
                                (game.moves.length + initialBlack) / 2,
                              ),
                            },
                            (_, row) => {
                              const wIdx = row * 2 - initialBlack;
                              const bIdx = row * 2 + 1 - initialBlack;
                              if (
                                activeCategory
                                  ? !matchesCategory(wIdx) &&
                                    !matchesCategory(bIdx)
                                  : criticalOnly &&
                                    !isCriticalGrade(allGrades[wIdx] ?? null) &&
                                    !isCriticalGrade(allGrades[bIdx] ?? null)
                              ) {
                                return null;
                              }
                              return (
                                <div className="move-row" key={row}>
                                  <span>
                                    {Number(game.fens[0].split(" ")[5]) + row}.
                                  </span>
                                  {[0, 1].map((offset) => {
                                    const index =
                                      row * 2 + offset - initialBlack;
                                    const m = game.moves[index];
                                    if (!m || !matchesCategory(index))
                                      return <span key={`empty-${offset}`} />;
                                    const g = allGrades[index];
                                    const pct = moveAccuracy(
                                      evaluations[index],
                                      evaluations[index + 1],
                                      m.color === "w",
                                      uci(index),
                                    );
                                    return (
                                      <button
                                        key={index}
                                        className={
                                          ply === index + 1 ? "current" : ""
                                        }
                                        onClick={() => {
                                          touchTick(touchPreferences.haptics);
                                          navigate(index + 1);
                                        }}
                                        aria-label={`${m.color === "w" ? "White" : "Black"} ${m.san}${g ? `, ${g}` : ""}`}
                                      >
                                        <span className="move-cell">
                                          <strong>{m.san}</strong>
                                          <small className="move-accuracy">
                                            {pct === null
                                              ? "Pending"
                                              : `${pct}% accuracy`}
                                          </small>
                                        </span>
                                        {g && (
                                          <span
                                            className={`move-dot ${g.toLowerCase()}`}
                                            title={g}
                                            aria-hidden="true"
                                          >
                                            <MoveGradeIcon grade={g} />
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              );
                            },
                          )}
                        </div>
                      </>
                    </section>
                  </>
                )}
              </div>
            </div>
          </aside>
        </div>
        {(mobileView === "learn" ||
          mobileView === "coach" ||
          learnTab === "openings" ||
          selectedOpening) && (
          <div hidden={mobileView !== "learn" && mobileView !== "coach"}>
            <DeferredViewBoundary>
              <LearningHub
                session={
                  mobileView === "coach" && coachPosition
                    ? coachPosition
                    : session
                }
                tab={mobileView === "coach" ? "coach" : learnTab}
                setTab={(tab) => {
                  setLearnTab(tab);
                  if (mobileView === "coach") selectMobileView("learn");
                }}
                visible={mobileView === "learn" || mobileView === "coach"}
                onBackFromCoach={
                  mobileView === "coach"
                    ? () => selectMobileView("review")
                    : undefined
                }
                selectedOpening={selectedOpening}
                onSelectOpening={setSelectedOpening}
                restorePractice={learnRestore}
                onMissingSource={setNotice}
                onReviewGame={(value, position) =>
                  void reviewStudyGame(value, position)
                }
                onSelect={(next) => {
                  if (mobileView === "coach" && coachPosition) {
                    if (betterMovesOpen)
                      selectAlternative(alternativeIndex, next);
                  } else navigate(next);
                  selectMobileView("review");
                }}
                onPlay={openPlay}
              />
            </DeferredViewBoundary>
          </div>
        )}
        {mobileView === "insights" && (
          <>
            <LearnHeading
              title="Game Insights"
              back="Back to Review"
              onBack={() => selectMobileView("review")}
            />
            <section
              className="panel game-summary-panel"
              aria-label="Game summary"
            >
              <h2>Game summary</h2>
              {(() => {
                const analysisStatusLabel = running
                  ? `Analysing · ${Math.round((100 * analysed) / game.fens.length)}%`
                  : complete
                    ? "Analysed"
                    : analysed > 0
                      ? `Partial · ${analysed}/${game.fens.length}`
                      : "Not analysed";
                return (
                  <div
                    className="game-identity"
                    aria-label="Current game details"
                  >
                    <strong>
                      {game.headers.White || "White"} vs{" "}
                      {game.headers.Black || "Black"}
                    </strong>
                    <dl>
                      {[
                        ["Result", game.headers.Result || "*"],
                        [
                          "Date",
                          game.headers.Date?.match(/\d/)
                            ? game.headers.Date.replace(/\?+/g, "–")
                            : "Unknown",
                        ],
                        ["Event", game.headers.Event || "Imported game"],
                        ["Time control", game.headers.TimeControl || "Unknown"],
                        [
                          "Opening",
                          game.headers.Opening ||
                            game.headers.ECO ||
                            "Not identified",
                        ],
                        [
                          "Source",
                          gameSource === "chesscom" ? "Chess.com" : "PGN",
                        ],
                        ["Engine", resultOptions.engine.name],
                        ["Analysis", analysisStatusLabel],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })()}
            </section>
            <EvalGraph
              evaluations={evaluations}
              moves={game.moves}
              currentPly={ply}
              grades={allGrades}
              onSelectPly={(next) => {
                setCategoryFilter(null);
                setCriticalOnly(false);
                navigate(next);
                selectMobileView("review");
              }}
            />
            <section
              className="panel game-summary-panel"
              aria-label="Move scoring"
            >
              <h2>Move scoring</h2>
              <div className="summary">
                <p className="muted">
                  {complete
                    ? "Full game review"
                    : "Partial results · analyse the full game for a complete review"}
                </p>
                <div className="accuracy-cards">
                  {["w", "b"].map((color) => {
                    return (
                      <div key={color}>
                        <small>
                          {color === "w" ? "White" : "Black"} accuracy
                        </small>
                        <strong>
                          {playerAccuracy(color) ?? "—"}
                          {playerAccuracy(color) !== null && <small>%</small>}
                        </strong>
                      </div>
                    );
                  })}
                </div>
                <div
                  className="summary-row summary-column-labels"
                  aria-hidden="true"
                >
                  <span>Move category</span>
                  <span>White</span>
                  <span>Black</span>
                </div>
                {labels.map((label) => (
                  <div className="summary-row" key={label}>
                    <span className={`badge ${label.toLowerCase()}`}>
                      <MoveGradeIcon grade={label} />
                      {label}
                    </span>
                    {(["w", "b"] as const).map((color) => {
                      const matches = game.moves.flatMap((m, i) =>
                        m.color === color && allGrades[i] === label
                          ? [i + 1]
                          : [],
                      );
                      return matches.length ? (
                        <button
                          type="button"
                          className="summary-count"
                          key={color}
                          aria-label={`Show ${categoryName(color, label)} moves (${matches.length})`}
                          onClick={() => {
                            if (playLocked) return;
                            setCriticalOnly(false);
                            setCategoryFilter({
                              pgn: activePgn,
                              grade: label,
                              color,
                            });
                            selectMobileView("review");
                            navigate(matches[0]);
                          }}
                        >
                          {matches.length}
                        </button>
                      ) : (
                        <strong key={color}>0</strong>
                      );
                    })}
                  </div>
                ))}
                <p className="muted">
                  ChessLens accuracy uses a fixed-strength expected-score model.
                  A calibrated performance rating is not available. Scores are
                  not directly comparable with Chess.com.
                </p>
              </div>
            </section>
            <GameReviewProfile
              key={activePgn}
              game={game}
              evaluations={evaluations}
              options={resultOptions}
              preferredPlayer={rememberedUsername()}
              onSelect={(next) => {
                setCategoryFilter(null);
                setCriticalOnly(false);
                navigate(next);
                selectMobileView("review");
              }}
            />
          </>
        )}
        {mobileView === "patterns" && (
          <>
            <LearnHeading
              title="My Patterns"
              back="Back to More"
              onBack={returnToMore}
            />
            <DeferredViewBoundary>
              <WeaknessDashboard
                onGames={portrait ? () => selectMobileView("games") : undefined}
                onOpen={openSavedReview}
                currentPlayers={[whiteName, blackName]}
                preferredPlayer={rememberedUsername()}
              />
            </DeferredViewBoundary>
          </>
        )}
        <LatestGameSync
          showControls={mobileView === "settings"}
          showBanner={mobileView === "games"}
          options={analysisOptions}
          blocked={!!playRequest || running || gamesBusy || backupBusy}
          onBusy={setLatestBusy}
          onOpen={openSavedReview}
        />
        {mobileView === "games" && (
          <DeferredViewBoundary>
            <GamesWorkspace
              stagedReader={stagedReader}
              onPlay={(s) => openPlay({ session: s })}
              onNewGame={() => openPlay({ fen: DEFAULT_POSITION })}
              onInvalidatePlay={(id) => {
                if (id === activePlay?.id) setPlayRequest(null);
              }}
              current={session}
              options={analysisOptions}
              running={running || latestBusy}
              onActivity={setGamesBusy}
              onOpen={openSavedReview}
              onImport={(value, source) => {
                setGameSource(source);
                importPgn(value);
              }}
            />
          </DeferredViewBoundary>
        )}
        <BoardAppearance
          value={boardPreferences}
          onChange={updateBoardPreferences}
          expanded={mobileView === "settings"}
        />
        <section
          className="panel engine-settings-page"
          aria-label="Engine settings"
        >
          <EngineSettings
            positions={game.fens.length}
            options={analysisOptions}
            onChange={changeAnalysisOptions}
            disabled={false}
            expanded
          />
        </section>
        <TouchSettings
          value={touchPreferences}
          onChange={updateTouchPreferences}
          onInstall={
            install
              ? () => {
                  install.prompt();
                  setInstall(null);
                }
              : undefined
          }
        />
        {storageError && (
          <div className="error storage-warning" role="alert">
            {storageError}
            <button onClick={() => setStorageError("")}>Dismiss</button>
          </div>
        )}
        {mobileView === "settings" && (
          <section className="panel device-preferences">
            <h2>Device storage</h2>
            <p role="status">
              {storageError
                ? "Some changes could not be saved. See the storage warning."
                : "Preferences save automatically on this device."}
            </p>
            <p className="muted">
              Settings and reviews are saved automatically on this browser.
              Saved games are separate from fetched-game caches.
            </p>
            <button
              onClick={() => {
                setAppAppearance(defaultAppearance);
                updateBoardPreferences({
                  theme: "classic",
                  badges: true,
                  pieceFinish: "sculpted",
                  pieceDesign: "chesslens",
                });
                updateTouchPreferences({
                  haptics: false,
                  sounds: true,
                  reducedMotion: false,
                  autoHideDock: true,
                });
                changeAnalysisOptions(defaultOptions);
                setFlipped(false);
                setArrowsEnabled(true);
                setSpeed("1");
                setCriticalOnly(false);
                setNotice("Settings reset. Saved games kept.");
              }}
            >
              Reset settings
            </button>
            <button
              onClick={async () => {
                if (
                  !window.confirm(
                    "Delete all saved games from this device? Your active review and settings will be kept.",
                  )
                )
                  return;
                try {
                  await clearSavedGames();
                  setNotice("Saved library cleared. Current review kept.");
                } catch {
                  setStorageError("Could not clear saved games.");
                }
              }}
            >
              Clear saved library
            </button>
          </section>
        )}
        {mobileView === "settings" && (
          <>
            <JobManager />
            <StorageSettings />
          </>
        )}
        {mobileView === "settings" && (
          <BackupSettings
            current={session}
            disabled={running}
            onBusy={setBackupBusy}
          />
        )}
        <footer>
          <span>◈ ChessLens · See your game differently.</span>
          <details>
            <summary>Engine, licenses & methodology</summary>
            <p>
              Stockfish.js 19.0.1 by Nathan Rugg, Chess.com and the Stockfish
              contributors. Unmodified Lite and Full single-thread WebAssembly
              builds. GPLv3. No warranty.
            </p>
            <p>
              <a href="./engine/lozza/LICENSE.txt">Lozza MIT license</a> ·{" "}
              <a
                href="https://github.com/op12no2/lozza/releases/tag/12.1"
                target="_blank"
                rel="noreferrer"
              >
                Lozza 12.1 source
              </a>{" "}
              · <a href="./engine/COPYING.txt">Stockfish GPLv3 license</a> ·{" "}
              <a href="./engine/stockfish-source.tar.gz">
                Corresponding engine source
              </a>{" "}
              ·{" "}
              <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.1">
                Upstream & build instructions
              </a>
            </p>
            <p>
              Grades use a fixed expected-points estimate from engine
              evaluation: Excellent ≤0.02, Good ≤0.05, Inaccuracy ≤0.10, Mistake
              ≤0.20, otherwise Blunder. Best matches the engine recommendation.
              Great needs a clear gap between comparable engine lines. Brilliant
              checks the sacrifice and immediate material recovery. Miss marks a
              new chance to win or save a game after an opponent’s error.
              ChessLens uses its own estimates. Accuracy averages 100 × exp(−6 ×
              expected-point loss). Equal-depth alternatives from the same
              search are preferred when available; otherwise two position
              searches are compared. Depth/time-limited results can change with
              deeper analysis.
              <a href="https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc">
                Read the classification reference
              </a>
              . App code: MIT; engine: GPLv3.
            </p>
            <p>
              Material lead uses pieces on the board: pawn 1, knight/bishop 3,
              rook 5, queen 9. Captured icons use recorded moves; imported
              starting positions may omit earlier captures.
            </p>
            <p>
              Offline use works after loading the app and running analysis
              online once. Installation support varies by browser.
            </p>
          </details>
        </footer>
      </main>
      <MoveDetails open={detailsOpen} onClose={() => setDetailsOpen(false)}>
        <p className="eyebrow">
          POSITION DETAILS · {resultOptions.engine.name}
        </p>
        <div className="eval-number">
          {branch ? "—" : score}
          <span>
            {branch
              ? "Variation · not analysed"
              : current?.mate !== undefined
                ? "Forced mate"
                : "White’s evaluation"}
          </span>
        </div>
        {current && !branch && (
          <p>
            Depth {current.depth}
            {current.cached ? " · cached" : ""}
          </p>
        )}
        {!branch && move && current && previous && (
          <>
            <p>
              {Math.round(
                reviewLoss(previous, current, move.color === "w", uci(ply - 1)),
              )}{" "}
              cp lost ·{" "}
              {(
                100 *
                expectedPointLoss(
                  previous,
                  current,
                  move.color === "w",
                  uci(ply - 1),
                )
              ).toFixed(1)}
              % expected-point loss
            </p>
            <p>{tacticalDesc?.detail}</p>
          </>
        )}
        {current && !branch && (
          <p>
            From this position: <strong>{bestSan()}</strong>
          </p>
        )}
        {pvMoves.length > 0 && !branch && (
          <p className="pv-line">
            {pvMoves.map((pv, i) => (
              <span key={i} className="pv-chip">
                {pv.moveNum ? pv.moveNum + "." : ""}
                {pv.san}
              </span>
            ))}
          </p>
        )}
      </MoveDetails>
      <MobileNavigation
        view={mobileView}
        onSelect={(view) => {
          if (view === "learn" && learnTab === "coach") setLearnTab("home");
          selectMobileView(view);
        }}
        running={running}
        autoHide={touchPreferences.autoHideDock}
        onHiddenChange={setChromeHidden}
      />
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
root.render(
  <p role="status" style={{ padding: 24 }}>
    Restoring your review…
  </p>,
);
void loadReview().then(({ session, warning }) => {
  root.render(
    <React.StrictMode>
      <App restored={session} storageWarning={warning} />
    </React.StrictMode>,
  );
});
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.warn);
  });

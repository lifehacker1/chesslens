import { useEffect, useMemo, useRef, useState } from "react";
import {
  type ArchiveMonth,
  type MonthCoverage,
  gameLocalDay,
  loadArchiveIndex,
  loadLocalMonth,
  localArchiveOptions,
  relevantArchiveMonths,
  validateArchiveMonths,
} from "./chesscomDateIndex";
import { cached } from "./gameCache";
import { fetchMonthGames, type ChessComGame } from "./chesscom";
import { monthActivity } from "./chesscomActivity";
import { activityForMonth, missingActivitySources } from "./calendarActivity";
import {
  makeActivitySource,
  readCalendarActivity,
  savedActivityRecords,
  storeCalendarIndex,
  storeCalendarSource,
  type ActivitySource,
} from "./calendarActivityStore";
import type { SavedGame } from "./reviewStorage";

type Summaries = Record<string, ReturnType<typeof monthActivity>>;
type Sources = Record<string, ActivitySource>;
interface DateBrowseSnapshot {
  year: string;
  sources: Sources;
  user: string;
  mode: "recent" | "month";
  index: ArchiveMonth[] | null;
  indexOwner: string;
  selected: string;
  coverage: MonthCoverage | null;
  error: string;
  activityOpen: boolean;
  day: string;
  indexObservedAt: number;
}
// View state survives Review within the page; compact archive activity has
// independent durable per-account storage, so page reloads need no new fetch.
let snapshot: DateBrowseSnapshot | undefined;
function acceptSource(old: Sources, next: ActivitySource): Sources {
  const prior = old[next.url];
  if (
    prior &&
    (prior.observedAt > next.observedAt || (!prior.invalid && next.invalid))
  )
    return old;
  return { ...old, [next.url]: next };
}
export function useChesscomDateBrowse(
  username: string,
  enabled: boolean,
  savedGames: readonly SavedGame[] = [],
) {
  const user = username.trim().toLowerCase();
  const initial = snapshot?.user === user ? snapshot : undefined;
  const [mode, setMode] = useState<"recent" | "month">(
    initial?.mode ?? "recent",
  );
  const [index, setIndex] = useState<ArchiveMonth[] | null>(
    initial?.index ?? null,
  );
  const [indexOwner, setIndexOwner] = useState(initial?.indexOwner ?? "");
  const [selected, setSelected] = useState(initial?.selected ?? "");
  const [coverage, setCoverage] = useState<MonthCoverage | null>(
    initial?.coverage ?? null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initial?.error ?? "");
  const [activityOpen, setActivityOpen] = useState(
    initial?.activityOpen ?? false,
  );
  const [day, setDay] = useState(initial?.day ?? "");
  const [year, setYear] = useState(initial?.year ?? "");
  const [sources, setSources] = useState<Sources>(initial?.sources ?? {});
  const [indexObservedAt, setIndexObservedAt] = useState(
    initial?.indexObservedAt ?? 0,
  );
  const [progress, setProgress] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const priorUser = useRef(user);
  const controller = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  const saved = useMemo(
    () => savedActivityRecords(user, savedGames),
    [user, savedGames],
  );
  const currentIndex = indexOwner === user ? index : null;
  const currentSources = indexOwner === user ? sources : {};
  const options = useMemo(
    () => (currentIndex ? localArchiveOptions(currentIndex) : []),
    [currentIndex],
  );
  const summaries = useMemo(() => {
    const result: Summaries = {};
    if (!currentIndex) return result;
    const savedMonths = new Set(
      saved
        .map(gameLocalDay)
        .filter(Boolean)
        .map((d) => d!.slice(0, 7)),
    );
    for (const key of options) {
      const relevant = relevantArchiveMonths(key, currentIndex);
      if (savedMonths.has(key) || relevant.some((e) => currentSources[e.url]))
        result[key] = activityForMonth(
          key,
          currentIndex,
          currentSources,
          saved,
        );
    }
    return result;
  }, [currentIndex, currentSources, options, saved]);
  const lastGeneratedAt = Math.max(
    0,
    ...Object.values(currentSources).map((source) => source.observedAt),
  );

  function cancel() {
    sequence.current++;
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setProgress("");
  }
  function reset() {
    setYear("");
    setSources({});
    setIndexObservedAt(0);
    setStorageWarning("");
    cancel();
    setIndex(null);
    setIndexOwner("");
    setSelected("");
    setCoverage(null);
    setActivityOpen(false);
    setDay("");
    setError("");
  }
  useEffect(() => {
    if (priorUser.current !== user) {
      priorUser.current = user;
      reset();
    }
  }, [user]);
  useEffect(() => {
    if (indexOwner && indexOwner !== user) return;
    snapshot = {
      year,
      sources,
      user,
      mode,
      index,
      indexOwner,
      selected,
      coverage,
      error,
      activityOpen,
      day,
      indexObservedAt,
    };
  }, [
    user,
    mode,
    index,
    indexOwner,
    selected,
    coverage,
    error,
    activityOpen,
    day,
    year,
    sources,
    indexObservedAt,
  ]);
  useEffect(() => {
    if (!enabled) cancel();
  }, [enabled]);
  useEffect(
    () => () => {
      sequence.current++;
      controller.current?.abort();
    },
    [],
  );
  function begin() {
    cancel();
    const current = ++sequence.current;
    const signal = new AbortController();
    controller.current = signal;
    setBusy(true);
    setError("");
    return { current, signal: signal.signal };
  }
  function storageFailed(current: number) {
    if (sequence.current === current)
      setStorageWarning(
        "Calendar data could not be saved to this device. Keep this page open or check browser storage.",
      );
  }
  async function persistSource(source: ActivitySource, current: number) {
    if (sequence.current === current)
      setSources((old) => acceptSource(old, source));
    try {
      await storeCalendarSource(source);
    } catch {
      storageFailed(current);
    }
  }
  async function hydrateSources(
    months: ArchiveMonth[],
    existing: Sources,
    current: number,
  ) {
    // Already fetched raw cache data is a complete response only while fresh;
    // once indexed, compact metadata no longer needs the evictable PGN cache.
    for (const entry of months) {
      if (existing[entry.url] && !existing[entry.url].invalid) continue;
      const raw = cached<ChessComGame[]>("month:" + entry.url);
      if (
        !raw ||
        Date.now() - raw.savedAt >= 900000 ||
        !Array.isArray(raw.data)
      )
        continue;
      const source = makeActivitySource(user, entry.url, raw.data, raw.savedAt);
      await persistSource(source, current);
    }
  }
  async function reloadIndex(refresh = true) {
    setYear("");
    const { current, signal } = begin();
    setCoverage(null);
    setSelected("");
    setActivityOpen(false);
    setDay("");
    let local: Sources = currentSources;
    try {
      try {
        const savedIndex = await readCalendarActivity(user);
        if (sequence.current !== current) return;
        local = { ...local };
        for (const source of Object.values(savedIndex.sources))
          local = acceptSource(local, source);
        setSources(local);
        if (savedIndex.index) {
          const months = validateArchiveMonths(user, savedIndex.index.urls);
          setIndex(months);
          setIndexOwner(user);
          setIndexObservedAt(savedIndex.index.observedAt);
          setSelected(localArchiveOptions(months)[0] || "");
          if (!refresh) {
            await hydrateSources(months, local, current);
            return;
          }
        }
      } catch {
        storageFailed(current);
      }
      const months = await loadArchiveIndex(user, signal);
      if (sequence.current !== current) return;
      setIndex(months);
      setIndexOwner(user);
      setIndexObservedAt(Date.now());
      setSelected(localArchiveOptions(months)[0] || "");
      try {
        await storeCalendarIndex(
          user,
          months.map((m) => m.url),
        );
      } catch {
        storageFailed(current);
      }
      await hydrateSources(months, local, current);
    } catch (e) {
      if (sequence.current === current && !signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not load archive months.",
        );
    } finally {
      if (sequence.current === current) setBusy(false);
    }
  }
  function switchMode(value: "recent" | "month") {
    if (value === mode) return;
    cancel();
    setMode(value);
    setYear("");
    setCoverage(null);
    setActivityOpen(false);
    setDay("");
    setError("");
    if (value === "month" && user && (!index || indexOwner !== user))
      void reloadIndex(false);
  }
  function chooseMonth(value: string) {
    cancel();
    setSelected(value);
    setCoverage(null);
    setActivityOpen(false);
    setDay("");
    setError("");
  }
  function showYear(value: string) {
    chooseMonth("");
    setYear(value);
  }
  async function fetchAndRemember(
    url: string,
    current: number,
    signal: AbortSignal,
  ) {
    const games = await fetchMonthGames(url, true, signal);
    signal.throwIfAborted();
    const source = makeActivitySource(user, url, games);
    await persistSource(source, current);
    return { games, source };
  }
  async function fillMonths(keys: string[], all: boolean, force = false) {
    if (!currentIndex || !keys.length) return;
    const pending = missingActivitySources(
      keys,
      currentIndex,
      currentSources,
      force,
    );
    if (!pending.length) return;
    const { current, signal } = begin();
    try {
      for (const [i, entry] of pending.entries()) {
        setProgress(`${i + 1} / ${pending.length} archive months`);
        const { source } = await fetchAndRemember(entry.url, current, signal);
        if (sequence.current !== current) return;
        if (source.invalid)
          throw Error("Archive contains incomplete game records.");
      }
    } catch (e) {
      if (sequence.current === current && !signal.aborted)
        setError(
          (all ? "History incomplete." : "Year incomplete.") +
            " Retry to continue from the missing months. " +
            (e instanceof Error ? e.message : "Could not load archive."),
        );
    } finally {
      if (sequence.current === current) {
        setProgress("");
        setBusy(false);
      }
    }
  }
  const fillYear = () =>
    fillMonths(
      options.filter((key) => key.startsWith(year + "-")),
      false,
    );
  const fillAll = () => fillMonths(options, true);
  async function refreshLatest() {
    if (!currentIndex || !user) return;
    const { current, signal } = begin();
    let indexChecked = false;
    try {
      // A completed saved index is coverage of the months known at the time,
      // not proof that Chess.com has not published a new monthly archive.
      // Discover first, without using reloadIndex's view-reset behavior.
      setProgress("Checking archive months");
      const fresh = await loadArchiveIndex(user, signal);
      signal.throwIfAborted();
      if (sequence.current !== current) return;
      // Retain old locally generated archive history if the service no longer
      // lists a previously observed source. All addresses remain same-account.
      const months = validateArchiveMonths(user, [
        ...currentIndex.map((entry) => entry.url),
        ...fresh.map((entry) => entry.url),
      ]);
      const nextOptions = localArchiveOptions(months);
      indexChecked = true;
      setIndex(months);
      setIndexOwner(user);
      setIndexObservedAt(Date.now());
      setSelected((old) =>
        nextOptions.includes(old) ? old : nextOptions[0] || "",
      );
      try {
        await storeCalendarIndex(
          user,
          months.map((entry) => entry.url),
        );
      } catch {
        storageFailed(current);
      }
      signal.throwIfAborted();
      if (sequence.current !== current) return;
      const needed = missingActivitySources(
        nextOptions,
        months,
        currentSources,
      );
      const latest = missingActivitySources(
        nextOptions.slice(0, 1),
        months,
        currentSources,
        true,
      );
      const pending = [
        ...new Map(
          [...needed, ...latest].map((entry) => [entry.url, entry]),
        ).values(),
      ].sort((a, b) => b.key.localeCompare(a.key));
      for (const [i, entry] of pending.entries()) {
        setProgress(`${i + 1} / ${pending.length} archive months`);
        const { source } = await fetchAndRemember(entry.url, current, signal);
        if (sequence.current !== current) return;
        if (source.invalid)
          throw Error("Archive contains incomplete game records.");
      }
    } catch (e) {
      if (sequence.current === current && !signal.aborted)
        setError(
          (indexChecked
            ? "Latest refresh incomplete. Saved activity retained."
            : "Could not check for new archive months. Saved activity may be out of date.") +
            " " +
            (e instanceof Error ? e.message : "Retry when connected."),
        );
    } finally {
      if (sequence.current === current) {
        setProgress("");
        setBusy(false);
      }
    }
  }
  async function loadMonth(key = selected) {
    if (!currentIndex || !key) return;
    setSelected(key);
    setYear(key.slice(0, 4));
    const { current, signal } = begin();
    setCoverage(null);
    setDay("");
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setError(
        "Offline: saved activity counts are available. Load games when connected.",
      );
      setBusy(false);
      return;
    }
    try {
      const result = await loadLocalMonth(
        key,
        currentIndex,
        signal,
        async (url) => (await fetchAndRemember(url, current, signal)).games,
      );
      if (sequence.current !== current) return;
      setCoverage(result);
    } catch (e) {
      if (sequence.current === current)
        setError(
          e instanceof Error ? e.message : "Could not load archive month.",
        );
    } finally {
      if (sequence.current === current) setBusy(false);
    }
  }
  return {
    mode,
    activityOpen,
    day: indexOwner === user && mode === "month" ? day : "",
    setActivityOpen,
    setDay,
    busy,
    error,
    index: currentIndex,
    year,
    showYear,
    summaries,
    progress,
    fillYear,
    fillAll,
    refreshLatest,
    selected,
    coverage: indexOwner === user ? coverage : null,
    options,
    switchMode,
    reloadIndex,
    chooseMonth,
    loadMonth,
    reset,
    cancel,
    storageWarning,
    lastGeneratedAt,
    indexObservedAt,
    missingSources: currentIndex
      ? missingActivitySources(options, currentIndex, currentSources).length
      : 0,
  };
}

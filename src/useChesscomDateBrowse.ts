import { useEffect, useRef, useState } from "react";
import {
  type ArchiveMonth,
  type MonthCoverage,
  loadArchiveIndex,
  loadLocalMonth,
  localArchiveOptions,
  relevantArchiveMonths,
} from "./chesscomDateIndex";

import { cached } from "./gameCache";
import { fetchMonthGames, type ChessComGame } from "./chesscom";
import { monthActivity } from "./chesscomActivity";

type Summaries = Record<string, ReturnType<typeof monthActivity>>;
interface DateBrowseSnapshot {
  year: string;
  summaries: Summaries;
  user: string;
  mode: "recent" | "month";
  index: ArchiveMonth[] | null;
  indexOwner: string;
  selected: string;
  coverage: MonthCoverage | null;
  error: string;
  activityOpen: boolean;
  day: string;
}
// One account and one selected month retained only for this page lifetime,
// so opening a game in Review and returning does not require another fetch.
let snapshot: DateBrowseSnapshot | undefined;
export function useChesscomDateBrowse(username: string, enabled: boolean) {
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
  const [summaries, setSummaries] = useState<Summaries>(
    initial?.summaries ?? {},
  );
  const [progress, setProgress] = useState("");
  const priorUser = useRef(user);
  const controller = useRef<AbortController | null>(null);
  const sequence = useRef(0);

  function cancel() {
    sequence.current++;
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setProgress("");
  }
  function reset() {
    setYear("");
    setSummaries({});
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
      summaries,
      user,
      mode,
      index,
      indexOwner,
      selected,
      coverage,
      error,
      activityOpen,
      day,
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
    summaries,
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
  async function reloadIndex() {
    setYear("");
    setSummaries({});
    const { current, signal } = begin();
    setIndex(null);
    setIndexOwner("");
    setCoverage(null);
    setSelected("");
    setActivityOpen(false);
    setDay("");
    try {
      const months = await loadArchiveIndex(user, signal);
      if (sequence.current !== current) return;
      setIndex(months);
      setIndexOwner(user);
      const options = localArchiveOptions(months);
      setSelected(options[0] || "");
      // The index contains URLs, never game counts. Seed only complete, fresh local months.
      const local: Summaries = {};
      for (const key of options) {
        const entries = relevantArchiveMonths(key, months).map((s) =>
          cached<ChessComGame[]>("month:" + s.url),
        );
        if (
          entries.length &&
          entries.every(
            (e) =>
              e &&
              Date.now() - e.savedAt < 900000 &&
              Array.isArray(e.data) &&
              e.data.every(
                (g) =>
                  g &&
                  typeof g.url === "string" &&
                  g.url.trim() &&
                  typeof g.pgn === "string" &&
                  g.pgn.trim(),
              ),
          )
        ) {
          local[key] = monthActivity(
            key,
            entries.flatMap((e) => e!.data),
            true,
          );
        }
      }
      setSummaries(local);
    } catch (e) {
      if (sequence.current === current)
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
      void reloadIndex();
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
  function remember(result: MonthCoverage) {
    const summary = monthActivity(
      result.month,
      result.games,
      !result.failed.length && !result.invalid,
    );
    setSummaries((old) => ({ ...old, [result.month]: summary }));
  }
  async function fillYear() {
    if (!index || indexOwner !== user || !year) return;
    const keys = localArchiveOptions(index).filter(
      (k) => k.startsWith(year + "-") && !summaries[k]?.complete,
    );
    const { current, signal } = begin();
    // Keep only adjacent source months while processing the year.
    const seen = new Map<string, ChessComGame[]>();
    try {
      for (const [i, key] of keys.entries()) {
        const sources = relevantArchiveMonths(key, index);
        for (const url of seen.keys())
          if (!sources.some((s) => s.url === url)) seen.delete(url);
        setProgress(i + 1 + " / " + keys.length);
        const result = await loadLocalMonth(key, index, signal, async (url) => {
          if (!seen.has(url))
            seen.set(url, await fetchMonthGames(url, true, signal));
          return seen.get(url)!;
        });
        if (sequence.current !== current) return;
        remember(result);
        if (result.failed.length || result.invalid) {
          setError(
            "Year incomplete. Retry to continue from the missing months.",
          );
          break;
        }
      }
    } catch (e) {
      if (sequence.current === current && !signal.aborted)
        setError(e instanceof Error ? e.message : "Year loading interrupted.");
    } finally {
      if (sequence.current === current) {
        setProgress("");
        setBusy(false);
      }
    }
  }
  async function loadMonth(key = selected) {
    if (!index || indexOwner !== user || !key) return;
    setSelected(key);
    setYear(key.slice(0, 4));
    const { current, signal } = begin();
    setCoverage(null);
    setDay("");
    try {
      const result = await loadLocalMonth(key, index, signal);
      if (sequence.current !== current) return;
      setCoverage(result);
      remember(result);
    } catch (e) {
      if (sequence.current === current)
        setError(
          e instanceof Error ? e.message : "Could not load archive month.",
        );
    } finally {
      if (sequence.current === current) setBusy(false);
    }
  }
  const currentIndex = indexOwner === user ? index : null;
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
    selected,
    coverage: indexOwner === user ? coverage : null,
    options: currentIndex ? localArchiveOptions(currentIndex) : [],
    switchMode,
    reloadIndex,
    chooseMonth,
    loadMonth,
    reset,
    cancel,
  };
}

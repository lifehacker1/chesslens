import { useEffect, useRef, useState } from "react";
import {
  type ArchiveMonth,
  type MonthCoverage,
  loadArchiveIndex,
  loadLocalMonth,
  localArchiveOptions,
} from "./chesscomDateIndex";

interface DateBrowseSnapshot {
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
  const priorUser = useRef(user);
  const controller = useRef<AbortController | null>(null);
  const sequence = useRef(0);

  function cancel() {
    sequence.current++;
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
  }
  function reset() {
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
      setSelected(localArchiveOptions(months)[0] || "");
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
  async function loadMonth() {
    if (!index || indexOwner !== user || !selected) return;
    const { current, signal } = begin();
    setCoverage(null);
    setDay("");
    try {
      const result = await loadLocalMonth(selected, index, signal);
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

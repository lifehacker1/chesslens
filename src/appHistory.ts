import { useEffect, useRef } from "react";

export type BackHandler = () => boolean | void;

interface BackEntry {
  id: symbol;
  priority: number;
  seq: number;
  onBack: BackHandler;
}

/**
 * Coordinates a single browser-history sentinel entry with active UI layers
 * (dialogs, focus views, Learn subviews, Play workspace, and non-root tabs)
 * so Android system back gestures step back inside the installed PWA instead
 * of immediately exiting.
 */
export function createHistoryBackController(
  win: Pick<Window, "history" | "addEventListener" | "removeEventListener">,
) {
  const stack: BackEntry[] = [];
  let inSentinel = false;
  let skipPopCount = 0;
  let syncScheduled = false;
  let initialized = false;
  let nextSeq = 0;

  function pushSentinel() {
    if (inSentinel) return;
    win.history.pushState({ chesslensSentinel: true }, "");
    inSentinel = true;
  }

  function syncSentinel() {
    syncScheduled = false;
    if (!initialized) return;
    if (stack.length > 0 && !inSentinel) {
      pushSentinel();
    } else if (stack.length === 0 && inSentinel) {
      inSentinel = false;
      skipPopCount++;
      win.history.back();
    }
  }

  function scheduleSync() {
    if (syncScheduled || !initialized) return;
    syncScheduled = true;
    queueMicrotask(syncSentinel);
  }

  function topEntry() {
    if (!stack.length) return undefined;
    let best = stack[0];
    for (let i = 1; i < stack.length; i++) {
      const entry = stack[i];
      if (
        entry.priority > best.priority ||
        (entry.priority === best.priority && entry.seq > best.seq)
      ) {
        best = entry;
      }
    }
    return best;
  }

  function onPopState() {
    if (skipPopCount > 0) {
      skipPopCount--;
      inSentinel = false;
      scheduleSync();
      return;
    }
    inSentinel = false;
    const top = topEntry();
    if (!top) return;
    const result = top.onBack();
    if (result === false) {
      pushSentinel();
      return;
    }
    if (stack.some((entry) => entry.id !== top.id)) {
      pushSentinel();
    }
  }

  function init() {
    if (initialized) return () => {};
    initialized = true;
    const state = win.history.state as { chesslensSentinel?: boolean } | null;
    if (!state?.chesslensSentinel) {
      win.history.replaceState({ chesslensRoot: true }, "");
      inSentinel = false;
    } else {
      inSentinel = true;
    }
    win.addEventListener("popstate", onPopState);
    scheduleSync();
    return () => {
      initialized = false;
      win.removeEventListener("popstate", onPopState);
    };
  }

  function push(id: symbol, onBack: BackHandler, priority = 3) {
    const existing = stack.findIndex((entry) => entry.id === id);
    if (existing >= 0) {
      stack[existing].onBack = onBack;
      stack[existing].priority = priority;
    } else {
      stack.push({ id, priority, seq: ++nextSeq, onBack });
    }
    scheduleSync();
  }

  function remove(id: symbol) {
    const idx = stack.findIndex((entry) => entry.id === id);
    if (idx < 0) return;
    stack.splice(idx, 1);
    scheduleSync();
  }

  function depth() {
    return stack.length;
  }

  return { init, push, remove, depth };
}

const defaultController =
  typeof window !== "undefined" ? createHistoryBackController(window) : null;

export function initAppHistory() {
  return defaultController?.init() ?? (() => {});
}

export function useHistoryBack(
  active: boolean,
  onBack: BackHandler,
  priority = 3,
) {
  const idRef = useRef<symbol | null>(null);
  if (!idRef.current) idRef.current = Symbol("chesslens-back");
  const backRef = useRef(onBack);
  backRef.current = onBack;

  useEffect(() => {
    if (!active || !defaultController) return;
    const id = idRef.current!;
    defaultController.push(id, () => backRef.current(), priority);
    return () => {
      defaultController.remove(id);
    };
  }, [active, priority]);
}

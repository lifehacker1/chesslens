import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LearnHeading } from "./LearnHeading";
import { ActionButton, TabStrip } from "./uiPrimitives";
import { GameIcon } from "./GameIcon";
import { useHistoryBack } from "./appHistory";
import { readPreferences, touchTick } from "./MobileShell";
import { playMoveSound } from "./moveSound";
import { isDarkSquare } from "./boardGeometry";
import {
  bestKey,
  board,
  configKey,
  defaults,
  draftKey,
  durations,
  empty,
  files,
  finish,
  heatmap,
  merge,
  labels,
  limit,
  modes,
  progressKey,
  ranks,
  readProgress,
  record,
  sides,
  start,
  totals,
  validConfig,
  validRound,
  type Config,
  type Counts,
  type Round,
} from "./coordinateTraining";
import "./coordinates.css";

function load() {
  try {
    const progress = readProgress();
    const config = JSON.parse(localStorage.getItem(configKey) ?? "null");
    const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null");
    const draft =
      validRound(saved) && !progress.history.some((r) => r.id === saved.id)
        ? ({ ...saved, interrupted: true } as Round)
        : null;
    return {
      config:
        draft?.config ?? (validConfig(config) ? (config as Config) : defaults),
      draft,
      progress,
      failed: false,
    };
  } catch {
    return { config: defaults, draft: null, progress: empty(), failed: true };
  }
}
function Choices<T extends string>({
  items,
  label,
  value,
  change,
}: {
  items: readonly T[];
  label: string;
  value: T;
  change: (t: T) => void;
}) {
  return (
    <TabStrip
      label={label}
      items={items.map((id) => ({ id, label: id }))}
      active={value}
      onSelect={change}
    />
  );
}
function MapBoard({ counts, black }: { counts: Counts; black: boolean }) {
  const [selected, select] = useState("");
  const c = counts[selected];
  return (
    <>
      <div className="ct-grid" role="group" aria-label="Accuracy heatmap">
        {board(black).map((s) => {
          const pair = counts[s];
          const pct = pair ? Math.round((pair[0] * 100) / pair[1]) : 0;
          const level =
            !pair || pair[1] < 3
              ? 0
              : pct >= 90
                ? 4
                : pct >= 75
                  ? 3
                  : pct >= 50
                    ? 2
                    : 1;
          return (
            <button
              type="button"
              key={s}
              data-level={level}
              aria-pressed={selected === s}
              aria-label={
                s + (pair ? " " + pair[0] + " of " + pair[1] : " untried")
              }
              onClick={() => select(s)}
            >
              {s}
              <small>{pair ? pct + "%" : "–"}</small>
            </button>
          );
        })}
      </div>
      <div role="status">
        {selected
          ? selected +
            " · " +
            (c
              ? c[0] +
                " of " +
                c[1] +
                " correct · " +
                totals({ [selected]: c }).average +
                "s"
              : "Untried")
          : Object.keys(counts).length
            ? "Tap a square for details"
            : "Finish a round to see accuracy"}
      </div>
      <small>
        Grey under 3 tries · Red below 50% · Orange 50–74% · Yellow 75–89% ·
        Green 90%+
      </small>
    </>
  );
}

type Phase = "setup" | "ready" | "active" | "paused" | "results" | "stats";
export function CoordinateTrainer({
  visible,
  onBack,
}: {
  visible: boolean;
  onBack: () => void;
}) {
  const [initial] = useState(load);
  const [error, setError] = useState(initial.failed);
  const [progress, setProgress] = useState(initial.progress);
  const [config, setConfig] = useState<Config>(initial.config);
  const [phase, setPhase] = useState<Phase>(initial.draft ? "paused" : "setup");
  const [round, setRound] = useState<Round | null>(initial.draft);
  const [statsBlack, setStatsBlack] = useState(config.side === "Black");
  const [feedback, setFeedback] = useState<{
    guess: string;
    answer: string;
  } | null>(null);
  const [partial, setPartial] = useState("");
  const [now, setNow] = useState(initial.draft?.elapsed ?? 0);
  const [advanced, setAdvanced] = useState(false);
  const [newBest, setNewBest] = useState(false);
  const playing = phase === "ready" || phase === "active";
  const live = useRef(round);
  const clock = useRef({ go: 0, response: 0, unlock: 0, running: false });
  const panel = useRef<HTMLDivElement>(null);
  const name = config.mode === "Name";
  const black =
    round?.black ??
    (config.side === "Black" ||
      (config.side === "Mixed" && !(progress.history[0]?.black ?? true)));
  const duration = limit(config);
  const left = Math.max(0, Math.ceil((duration - now) / 1000));
  const best = progress.best[bestKey(config)] ?? 0;
  const stats = totals(round?.counts ?? {});
  const [prefs, setPrefs] = useState(readPreferences);
  function save(key: string, value: unknown) {
    if (initial.failed) return false;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      setError(true);
    }
  }
  function update(r: Round) {
    live.current = r;
    setRound(r);
    save(draftKey, r);
  }
  function setup() {
    setRound(null);
    live.current = null;
    setPhase("setup");
    setAdvanced(false);
  }
  function begin(r: Round) {
    setNewBest(false);
    setPrefs(readPreferences);
    const go = performance.now() + 2000;
    clock.current = {
      go: go - r.elapsed,
      response: go,
      unlock: go,
      running: true,
    };
    setFeedback(null);
    setPartial("");
    setNow(-2000);
    update(r);
    setPhase("ready");
  }
  function complete(r: Round) {
    clock.current.running = false;
    setRound(r);
    live.current = null;
    setPhase("results");
    setStatsBlack(r.black);
    // Preserve results imported or completed in another tab during this round.
    let latest = progress;
    if (!initial.failed) {
      try {
        latest = merge(progress, readProgress());
      } catch {
        setError(true);
        setProgress(finish(progress, r));
        return;
      }
    }
    const next = finish(latest, r);
    setNewBest(
      (next.best[bestKey(config)] ?? 0) > (latest.best[bestKey(config)] ?? 0),
    );
    setProgress(next);
    if (save(progressKey, next)) save(draftKey, null);
  }
  function pause() {
    const r = live.current;
    if (!r || !clock.current.running) return;
    const elapsed = Math.max(
      r.elapsed,
      Math.round(performance.now() - clock.current.go),
    );
    if (elapsed >= limit(r.config)) {
      complete({ ...r, elapsed: limit(r.config) });
      return;
    }
    clock.current.running = false;
    update({ ...r, elapsed, interrupted: true });
    setPhase("paused");
    setNow(elapsed);
    setFeedback(null);
    setPartial("");
  }
  const pauseRef = useRef(pause);
  useLayoutEffect(() => {
    pauseRef.current = pause;
  });
  useLayoutEffect(() => {
    if (!visible) pauseRef.current();
    const hide = () => {
      if (document.hidden) pauseRef.current();
    };
    const stop = () => pauseRef.current();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [visible]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const c = clock.current,
        r = live.current,
        t = performance.now();
      if (!r || !c.running) return;
      if (phase === "ready" && t < c.response) {
        setNow(Math.floor((t - c.response) / 1000) * 1000);
        return;
      }
      if (phase === "ready") setPhase("active");
      const elapsed = Math.floor(t - c.go);
      if (elapsed >= duration) {
        complete({ ...r, elapsed: duration });
        return;
      }
      setNow(Math.floor(elapsed / 1000) * 1000);
      if (t >= c.unlock) setFeedback(null);
    }, 50);
    return () => clearInterval(timer);
  }, [playing, phase, duration]);
  useLayoutEffect(() => {
    if (visible) {
      window.scrollTo(0, 0);
      panel.current?.querySelector("h1")?.focus({ preventScroll: true });
    }
  }, [phase, visible]);
  useLayoutEffect(() => {
    if (phase !== "active") return;
    if (feedback)
      clock.current.unlock =
        performance.now() + (feedback.guess === feedback.answer ? 180 : 540);
    else clock.current.response = performance.now();
  }, [phase, feedback]);
  function answer(guess: string) {
    const r = live.current,
      c = clock.current,
      t = performance.now();
    // A slow audio startup or render must never score a tap on the previous prompt.
    if (
      !r ||
      feedback ||
      r !== round ||
      phase !== "active" ||
      !c.running ||
      t < c.unlock
    )
      return;
    const elapsed = Math.floor(t - c.go);
    if (elapsed >= duration) {
      complete({ ...r, elapsed: duration });
      return;
    }
    const ok = guess === r.target;
    const result = record(
      r,
      guess,
      elapsed,
      Math.max(0, Math.round(t - c.response)),
    );
    c.unlock = Infinity;
    setPartial("");
    setFeedback({ answer: r.target, guess });
    update(result);
    playMoveSound(prefs.sounds, !ok);
    touchTick(prefs.haptics, ok ? 8 : 24);
  }
  function key(k: string) {
    if (phase !== "active" || !name || feedback || k.length !== 1) return;
    if (!files.includes(k) && !ranks.includes(k)) return;
    if (!partial || files.includes(partial) === files.includes(k))
      setPartial(k);
    else answer(files.includes(k) ? k + partial : partial + k);
  }
  useEffect(() => {
    if (!visible || !name || phase !== "active") return;
    const handler = (e: KeyboardEvent) => {
      if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey)
        key(e.key.toLowerCase());
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  function back() {
    if (playing) {
      pause();
      onBack();
    } else if (phase === "stats" || phase === "results") setup();
    else onBack();
  }
  useHistoryBack(
    visible && (playing || phase === "stats" || phase === "results"),
    back,
    4,
  );
  function change(p: Partial<Config>) {
    const next = { ...config, ...p };
    if (p.mode) setAdvanced(false);
    setConfig(next);
    save(configKey, next);
  }
  const target = feedback?.answer ?? round?.target;
  const showBoard = playing || phase === "setup";
  const view = phase === "stats" || phase === "results";
  return (
    <div
      className="ct"
      data-visible={visible || undefined}
      data-phase={phase}
      ref={panel}
      data-playing={(playing && visible) || undefined}
      data-motion={!prefs.reducedMotion}
    >
      <div className="ct-header">
        <LearnHeading
          title={
            phase === "results"
              ? "Round complete"
              : phase === "stats"
                ? "Accuracy map"
                : "Coordinates"
          }
          back={view ? "Back to setup" : "Back to Learn"}
          onBack={back}
        />
        {phase === "setup" && (
          <>
            <ActionButton
              aria-label="Accuracy heatmap"
              onClick={() => {
                setStatsBlack(black);
                setPhase("stats");
              }}
            >
              <GameIcon name="analyse" />
            </ActionButton>
            <ActionButton
              aria-label="Coordinate settings"
              aria-expanded={advanced}
              onClick={() => setAdvanced(!advanced)}
            >
              <GameIcon name="settings" />
            </ActionButton>
          </>
        )}
        {playing && (
          <ActionButton aria-label="Pause" onClick={pause}>
            Ⅱ
          </ActionButton>
        )}
      </div>
      {error && (
        <small role="alert">
          Storage unavailable or unreadable. Progress may only last this visit.
        </small>
      )}
      {phase === "setup" && (
        <>
          <Choices
            items={modes}
            label="Exercise"
            value={config.mode}
            change={(mode) => change({ mode })}
          />
          {advanced && name && (
            <small>
              Enter the file and rank in either order. Labels stay hidden.
            </small>
          )}
          {advanced && !name && (
            <>
              <small>Square labels · Find mode</small>
              <Choices
                items={labels}
                label="Labels"
                value={config.labels}
                change={(labels) => change({ labels })}
              />
            </>
          )}
        </>
      )}
      {playing && (
        <div className="ct-meter" data-low={left <= 5}>
          <b>
            {phase === "ready"
              ? "Ready"
              : isFinite(duration)
                ? left + "s"
                : Math.floor(now / 1000) + "s"}
          </b>
          <span>✓ {stats.hits}</span>
          <span>{stats.accuracy}%</span>
          <span>Streak {round?.streak}</span>
        </div>
      )}
      {playing && isFinite(duration) && (
        <div className="ct-track" aria-hidden="true">
          <div
            style={{ width: 100 * (1 - Math.max(0, now) / duration) + "%" }}
          />
        </div>
      )}
      {showBoard && (
        <>
          <div
            className="ct-prompt"
            data-result={feedback ? true : undefined}
            aria-live="polite"
          >
            {phase === "setup"
              ? name
                ? "Name the marked square"
                : "Tap the square shown"
              : phase === "ready"
                ? Math.max(1, Math.ceil(-now / 1000))
                : feedback
                  ? feedback.guess === feedback.answer
                    ? "✓ " +
                      (round && round.streak % 5 === 0
                        ? round.streak + " in a row"
                        : feedback.answer)
                    : "✕  " + feedback.guess + " → " + feedback.answer
                  : name
                    ? partial
                      ? files.includes(partial)
                        ? partial + " _"
                        : "_ " + partial
                      : "?"
                    : target}
            <small>{black ? "Black" : "White"} side</small>
          </div>
          <div className="ct-grid" role="group" aria-label="Coordinate board">
            {board(black).map((s, i) => {
              const prompt =
                name &&
                !feedback &&
                (phase === "setup"
                  ? s === "e4"
                  : phase === "active" && s === target);
              const mark =
                feedback?.answer === s
                  ? "✓"
                  : feedback?.guess === s
                    ? "✕"
                    : prompt
                      ? "●"
                      : "";
              const assisted = !name && config.labels !== "Hidden";
              return (
                <button
                  key={s}
                  type="button"
                  className={isDarkSquare(s) ? "dark" : "light"}
                  aria-label={
                    name
                      ? "Row " +
                        (Math.floor(i / 8) + 1) +
                        " column " +
                        ((i % 8) + 1) +
                        (prompt ? " marked" : "")
                      : s
                  }
                  disabled={phase !== "active" || name}
                  data-mark={mark || undefined}
                  onClick={() => answer(s)}
                >
                  {mark ||
                    (assisted && config.labels === "All" ? (
                      s
                    ) : assisted ? (
                      <>
                        {i % 8 === 0 && <small>{s[1]}</small>}
                        {i >= 56 && <small>{s[0]}</small>}
                      </>
                    ) : null)}
                </button>
              );
            })}
          </div>
        </>
      )}
      {phase === "setup" && (
        <>
          <Choices
            items={sides}
            label="Orientation"
            value={config.side}
            change={(side) => change({ side })}
          />
          <Choices
            items={durations}
            label="Time"
            value={config.duration}
            change={(duration) => change({ duration })}
          />
          <ActionButton
            variant="primary"
            onClick={() =>
              begin(start(config, progress.history[0]?.black ?? true))
            }
          >
            <GameIcon name="play" /> Start{best > 0 ? " · Best " + best : ""}
          </ActionButton>
        </>
      )}
      {playing && name && (
        <div className="ct-keys">
          {[...files, ...ranks].map((k) => (
            <ActionButton
              key={k}
              aria-pressed={partial === k}
              disabled={phase !== "active"}
              onClick={() => key(k)}
            >
              {k}
            </ActionButton>
          ))}
        </div>
      )}
      {phase === "paused" && round && (
        <>
          <h2>
            Paused · {config.mode} · {black ? "Black" : "White"}
          </h2>
          <p>
            {stats.hits} correct ·{" "}
            {isFinite(duration)
              ? left + "s left · Practice only after pausing"
              : "Unlimited"}
          </p>
          <ActionButton variant="primary" onClick={() => begin(round)}>
            Resume
          </ActionButton>
          <ActionButton
            onClick={() => {
              if (stats.n) complete(round);
              else {
                save(draftKey, null);
                setup();
              }
            }}
          >
            {stats.n ? "Finish round" : "Discard round"}
          </ActionButton>
        </>
      )}
      {phase === "active" && !isFinite(duration) && round && (
        <ActionButton
          onClick={() =>
            complete({
              ...round,
              elapsed: Math.floor(performance.now() - clock.current.go),
            })
          }
        >
          Finish round
        </ActionButton>
      )}
      {view && (
        <>
          {phase === "results" && round && (
            <>
              <div className="ct-score">
                {newBest && <strong>Personal best</strong>}
                <b>{stats.hits} correct</b>
                <span>
                  {stats.accuracy}% · {stats.n ? stats.average + "s" : "—"}{" "}
                  average · {round.longest} streak
                </span>
              </div>
              <ActionButton
                variant="primary"
                onClick={() => begin(start(config, round.black))}
              >
                <GameIcon name="refresh" /> Play again
              </ActionButton>
            </>
          )}
          <strong>
            {config.mode} ·{" "}
            {phase === "stats"
              ? progress.history.length === 1
                ? "Last round"
                : "Recent rounds"
              : black
                ? "Black"
                : "White"}
          </strong>
          {phase === "stats" && (
            <Choices
              items={["White", "Black"] as const}
              label="Heatmap side"
              value={statsBlack ? "Black" : "White"}
              change={(s) => setStatsBlack(s === "Black")}
            />
          )}
          <MapBoard
            key={String(statsBlack)}
            black={statsBlack}
            counts={
              phase === "results" && round
                ? round.counts
                : heatmap(progress.history, statsBlack, config.mode)
            }
          />
        </>
      )}
    </div>
  );
}

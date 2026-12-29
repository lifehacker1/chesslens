import { usePortraitPhone } from "./usePortraitPhone";
import { GameIcon } from "./GameIcon";
import { touchTick } from "./MobileShell";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { replaySpeeds, type ReplaySpeed } from "./replaySpeed";
interface Props {
  speed: ReplaySpeed;
  onSpeed: (speed: ReplaySpeed) => void;
  ply: number;
  moves: string[];
  branch: boolean;
  variationLabel?: string;
  playing: boolean;
  arrows: boolean;
  running: boolean;
  complete: boolean;
  focused: boolean;
  onFocus: () => void;
  haptics: boolean;
  sounds: boolean;
  onNavigate: (ply: number) => void;
  onReturn: () => void;
  onFlip: () => void;
  onArrows: () => void;
  onPlay: () => void;
  onSeek: (direction: 1 | -1) => void;
  onAnalyse: () => void;
  onDetails: () => void;
  onInsights: () => void;
  explainAvailable: boolean;
  onLearn: () => void;
  onPractice: () => void;
  betterAvailable: boolean;
  betterOpen: boolean;
  onBetter: () => void;
}
export function ReplayNavigation(p: Props) {
  const portrait = usePortraitPhone();
  const feedback = (action: () => void) => {
    touchTick(p.haptics);
    action();
  };
  return (
    <div
      className="navigation replay-navigation board-controls"
      role="group"
      aria-label="Move navigation"
    >
      <BoardStep
        direction="previous"
        disabled={!p.ply && (!p.branch || !!p.variationLabel)}
        onStep={() => feedback(() => p.onNavigate(p.ply - 1))}
      />
      <button
        aria-label={p.playing ? "Pause review" : "Auto-play review"}
        title={p.playing ? "Pause review" : "Auto-play review"}
        onClick={() => feedback(p.onPlay)}
      >
        <ControlIcon kind={p.playing ? "pause" : "play"} />
      </button>
      <BoardStep
        direction="next"
        disabled={p.ply === p.moves.length && (!p.branch || !!p.variationLabel)}
        onStep={() => feedback(() => p.onNavigate(p.ply + 1))}
      />
      <button
        className="replay-better"
        aria-label="Better move"
        title={
          p.variationLabel
            ? "Next engine variation"
            : "Compare engine variations"
        }
        aria-pressed={p.betterOpen}
        aria-expanded={p.betterOpen}
        aria-controls="better-move-lines"
        disabled={!p.betterAvailable}
        onClick={p.onBetter}
      >
        <ControlIcon kind="compare" />
        {p.variationLabel && (
          <span className="variation-counter">
            {p.variationLabel.split(" · ")[0].replace("Variation ", "")}
          </span>
        )}
      </button>
      <button
        className="review-insights-action"
        aria-label="Game Insights"
        onClick={p.onInsights}
      >
        <GameIcon name="analyse" /> Insights
      </button>
      <BoardTools label="Review tools" haptics={p.haptics}>
        {(run) => (
          <>
            <label className="replay-speed">
              Autoplay speed
              <select
                value={p.speed}
                onChange={(e) => p.onSpeed(e.target.value as ReplaySpeed)}
              >
                {replaySpeeds.map((speed) => (
                  <option key={speed} value={speed}>
                    {speed}×
                  </option>
                ))}
              </select>
            </label>
            {p.focused && p.branch && (
              <button onClick={() => run(p.onReturn)}>
                {portrait && <GameIcon name="undo" />} Return to game
              </button>
            )}
            <button onClick={() => run(p.onPractice)}>
              {portrait && <GameIcon name="play" />} Play from this position
            </button>
            <button
              disabled={!p.explainAvailable}
              onClick={() => run(p.onLearn)}
            >
              {portrait && <GameIcon name="coach" />} Explain move
            </button>
            <button
              onClick={() => run(p.onDetails)}
              aria-label="Position details"
            >
              {portrait && <GameIcon name="search" />} Position details
            </button>
            <button
              onClick={() => run(p.onAnalyse)}
              aria-label={
                p.complete ? "Analyse again" : "Start engine analysis"
              }
              disabled={p.running}
            >
              {portrait && <GameIcon name="analyse" />}
              {p.running
                ? "Analysis in progress"
                : p.complete
                  ? portrait
                    ? "Analyse again"
                    : "↗ Analyse again"
                  : portrait
                    ? "Analyse game"
                    : "↗ Analyse game"}
            </button>
            <button
              disabled={!p.ply && !p.branch}
              onClick={() => run(() => p.onNavigate(0))}
              aria-label="First position"
            >
              {portrait ? <GameIcon name="first" /> : "⇤ "}First position
            </button>
            <button
              disabled={p.ply === p.moves.length && !p.branch}
              onClick={() => run(() => p.onNavigate(p.moves.length))}
              aria-label="Last position"
            >
              {portrait ? <GameIcon name="last" /> : "⇥ "}Last position
            </button>
            <button
              onClick={() => run(p.onFocus)}
              aria-label={p.focused ? "Exit focus view" : "Expand board"}
            >
              {portrait ? (
                <GameIcon name={p.focused ? "collapse" : "expand"} />
              ) : p.focused ? (
                "↙ "
              ) : (
                "⛶ "
              )}
              {p.focused ? "Exit focus" : "Expand board"}
            </button>
            <button onClick={() => run(p.onFlip)} aria-label="Flip board">
              {portrait ? <GameIcon name="refresh" /> : "↻ "}Flip board
            </button>
            <button
              onClick={() => run(p.onArrows)}
              aria-label="Toggle tactical arrows"
              aria-pressed={p.arrows}
            >
              {portrait && <GameIcon name="arrows" />} Arrows{" "}
              {p.arrows ? "on" : "off"}
            </button>
            <button
              disabled={!p.ply || p.branch}
              onClick={() => run(() => p.onSeek(-1))}
              aria-label="Previous blunder"
            >
              {portrait ? <GameIcon name="previous" /> : "← "}Previous key move
            </button>
            <button
              disabled={p.ply >= p.moves.length || p.branch}
              onClick={() => run(() => p.onSeek(1))}
              aria-label="Next blunder"
            >
              {portrait && <GameIcon name="next" />} Next key move
              {!portrait && " →"}
            </button>
          </>
        )}
      </BoardTools>
    </div>
  );
}

export function BoardTools({
  label = "Board tools",
  haptics = false,
  children,
}: {
  label?: string;
  haptics?: boolean;
  children: (run: (action: () => void) => void) => ReactNode;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [placement, setPlacement] = useState<"above" | "below">("above");
  const [menuHeight, setMenuHeight] = useState(320);
  const measureMenu = useCallback(() => {
    if (!menu.current?.open) return;
    const rect = menu.current.getBoundingClientRect();
    const mobile = matchMedia("(max-width:800px)").matches;
    const headerBottom = mobile
      ? 0
      : Math.max(
          0,
          document.querySelector(".app > header")?.getBoundingClientRect()
            .bottom || 0,
        );
    const above = rect.top - headerBottom - 12,
      below = innerHeight - rect.bottom - (mobile ? 85 : 16);
    setPlacement(above >= below ? "above" : "below");
    setMenuHeight(Math.max(48, Math.max(above, below)));
  }, []);
  useEffect(() => {
    let frame = 0;
    const reflow = (event: Event) => {
      if (
        !menu.current?.open ||
        (event.type === "scroll" &&
          event.target instanceof Node &&
          menu.current.contains(event.target))
      )
        return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measureMenu);
    };
    // Rotation changes both the viewport and the trigger's position.
    // Capture ancestor scrolling, but don't reposition while reading the menu.
    window.addEventListener("resize", reflow);
    window.addEventListener("scroll", reflow, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", reflow);
      window.removeEventListener("scroll", reflow, true);
    };
  }, [measureMenu]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node))
        menu.current.open = false;
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open) {
        menu.current.open = false;
        menu.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const run = (action: () => void) => {
    touchTick(haptics);
    const details = menu.current;
    if (details) {
      const hadFocus = details.contains(document.activeElement);
      details.open = false;
      // Do this before the action: a navigation, dialog or Max board view
      // must remain free to move focus to its own destination.
      if (hadFocus)
        details.querySelector("summary")?.focus({ preventScroll: true });
    }
    action();
  };
  return (
    <details
      className={`replay-menu ${placement}`}
      ref={menu}
      onToggle={measureMenu}
    >
      <summary aria-label={label} title={label}>
        <ControlIcon kind="more" />
      </summary>
      <div className="replay-menu-content" style={{ maxHeight: menuHeight }}>
        {children(run)}
      </div>
    </details>
  );
}

export function BoardStep({
  direction,
  disabled,
  onStep,
  label,
}: {
  direction: "previous" | "next";
  disabled?: boolean;
  onStep: () => void;
  label?: string;
}) {
  const name =
    label ?? (direction === "previous" ? "Previous move" : "Next move");
  return (
    <button
      type="button"
      className={
        direction === "next" ? "replay-step replay-next" : "replay-step"
      }
      aria-label={name}
      title={
        label ??
        (direction === "previous" ? "Previous move (←)" : "Next move (→)")
      }
      disabled={disabled}
      onClick={onStep}
    >
      <ControlIcon kind={direction} />
    </button>
  );
}

export function ControlIcon({
  kind,
}: {
  kind: "previous" | "next" | "play" | "pause" | "compare" | "more";
}) {
  const paths = {
    previous: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    play: "M8 5l11 7-11 7Z",
    pause: "M8 5v14M16 5v14",
    compare: "M4 7h14m-4-4 4 4-4 4M20 17H6m4-4-4 4 4 4",
    more: "M5 12h.01M12 12h.01M19 12h.01",
  };
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth={kind === "more" ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[kind]} />
    </svg>
  );
}

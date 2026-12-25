import { usePortraitPhone } from "./usePortraitPhone";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { GameIcon } from "./GameIcon";
import { SurfacePanel } from "./uiPrimitives";
import navReviewUrl from "./assets/stitch/nav-review.svg";
import navGamesUrl from "./assets/stitch/nav-games.svg";
import navNewGameUrl from "./assets/stitch/nav-new-game.svg";
import navLearnUrl from "./assets/stitch/nav-learn.svg";
import navMoreUrl from "./assets/stitch/nav-more.svg";
export type MobileView =
  | "review"
  | "games"
  | "patterns"
  | "coach"
  | "insights"
  | "learn"
  | "settings"
  | "play"
  | "more";
const items: {
  id: MobileView;
  label: string;
  path: string;
  iconUrl: string;
}[] = [
  {
    id: "review",
    label: "Review",
    path: "M4 4h16v16H4z M4 12h16 M12 4v16",
    iconUrl: navReviewUrl,
  },
  {
    id: "games",
    label: "Games",
    path: "M7 4h13v14H7z M4 7v13h13 M10 8h7 M10 12h5",
    iconUrl: navGamesUrl,
  },
  {
    id: "play",
    label: "New game",
    path: "M12 3v18 M3 12h18",
    iconUrl: navNewGameUrl,
  },
  {
    id: "learn",
    label: "Learn",
    path: "M3 5h7l2 2 2-2h7v14h-7l-2 2-2-2H3z M12 7v14",
    iconUrl: navLearnUrl,
  },
  {
    id: "more",
    label: "More",
    path: "M5 12h.01 M12 12h.01 M19 12h.01",
    iconUrl: navMoreUrl,
  },
];
export interface TouchPreferences {
  haptics: boolean;
  sounds: boolean;
  reducedMotion: boolean;
  autoHideDock: boolean;
}
export function readPreferences(): TouchPreferences {
  try {
    const saved = JSON.parse(localStorage.getItem("chesslens-touch") || "{}");
    return {
      haptics: saved.haptics === true,
      sounds: saved.sounds !== false,
      reducedMotion: saved.reducedMotion === true,
      autoHideDock: saved.autoHideDock !== false,
    };
  } catch {
    return {
      haptics: false,
      sounds: true,
      reducedMotion: false,
      autoHideDock: true,
    };
  }
}
export function touchTick(enabled: boolean, duration = 8) {
  if (enabled && typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate(duration);
    } catch {
      /* Optional feedback; unsupported devices retain visual feedback. */
    }
  }
}
export function MobileNavigation({
  view,
  onSelect,
  running,
  autoHide = true,
  onHiddenChange,
}: {
  view: MobileView;
  onSelect: (view: MobileView) => void;
  running: boolean;
  autoHide?: boolean;
  onHiddenChange?: (hidden: boolean) => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    onHiddenChange?.(hidden);
  }, [hidden, onHiddenChange]);

  useEffect(() => {
    setHidden(false);
    if (!autoHide || typeof window === "undefined") return;

    const compactQuery = window.matchMedia("(max-width: 800px)");
    const lastScrollByTarget = new WeakMap<EventTarget, number>();
    let lastActiveTarget: EventTarget = window;
    let raf = 0;
    const isTextInput = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      target.matches(
        'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea',
      );

    const keyboardOpen = () =>
      isTextInput(document.activeElement) ||
      window.innerHeight -
        (window.visualViewport?.height ?? window.innerHeight) >
        120;

    const evaluateTarget = (target: EventTarget) => {
      if (!compactQuery.matches) {
        setHidden(false);
        return;
      }
      // A tap leaves its tab focused even while the player swipes the move list.
      // Keep navigation on screen only when it has visible keyboard focus.
      if (navRef.current?.querySelector(":focus-visible")) {
        setHidden(false);
        return;
      }
      if (keyboardOpen()) {
        setHidden(true);
        return;
      }

      const isRoot =
        target === window ||
        target === document ||
        target === document.documentElement ||
        target === document.body;

      if (isRoot) {
        const y = Math.max(0, window.scrollY);
        const scrollable =
          document.documentElement.scrollHeight - window.innerHeight;
        const prev = lastScrollByTarget.get(window) ?? 0;
        if (scrollable <= 240 || y <= 48 || y >= scrollable - 24) {
          setHidden(false);
          lastScrollByTarget.set(window, y);
          return;
        }
        const delta = y - prev;
        if (delta > 12 && y > 72) {
          setHidden(true);
          lastScrollByTarget.set(window, y);
        } else if (delta < -8) {
          setHidden(false);
          lastScrollByTarget.set(window, y);
        }
        return;
      }

      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.programmaticScroll === "1") {
        lastScrollByTarget.set(target, Math.max(0, target.scrollTop));
        return;
      }
      if (
        target.clientHeight < 80 ||
        target.scrollHeight - target.clientHeight <= 40
      )
        return;

      const y = Math.max(0, target.scrollTop);
      const prev = lastScrollByTarget.get(target) ?? 0;
      if (y <= 16) {
        setHidden(false);
        lastScrollByTarget.set(target, y);
        return;
      }
      const delta = y - prev;
      if (delta > 16 && y > 24) {
        setHidden(true);
        lastScrollByTarget.set(target, y);
      } else if (delta < -8) {
        setHidden(false);
        lastScrollByTarget.set(target, y);
      }
    };

    const scheduleScroll = (event?: Event) => {
      if (event?.target) lastActiveTarget = event.target;
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          raf = 0;
          evaluateTarget(lastActiveTarget);
        });
      }
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!compactQuery.matches) return;
      if (navRef.current?.contains(event.target as Node)) {
        setHidden(false);
        return;
      }
      if (isTextInput(event.target)) setHidden(true);
    };

    let focusOutTimer = 0;
    const onFocusOut = (event: FocusEvent) => {
      if (!isTextInput(event.target)) return;
      window.clearTimeout(focusOutTimer);
      focusOutTimer = window.setTimeout(() => {
        if (!keyboardOpen()) setHidden(false);
      }, 60);
    };

    const onViewportResize = () => {
      // Re-evaluate current focus rather than keeping the keyboard state of a
      // field that may have unmounted when the view changed.
      setHidden(compactQuery.matches && keyboardOpen());
    };

    window.addEventListener("scroll", scheduleScroll, { passive: true });
    document.addEventListener("scroll", scheduleScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", onViewportResize);
    window.visualViewport?.addEventListener("resize", onViewportResize);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    compactQuery.addEventListener("change", onViewportResize);

    return () => {
      window.removeEventListener("scroll", scheduleScroll);
      document.removeEventListener("scroll", scheduleScroll, { capture: true });
      window.removeEventListener("resize", onViewportResize);
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      compactQuery.removeEventListener("change", onViewportResize);
      if (raf) window.cancelAnimationFrame(raf);
      window.clearTimeout(focusOutTimer);
    };
  }, [autoHide, view]);

  return (
    <nav
      ref={navRef}
      className="mobile-app-nav"
      aria-label="App navigation"
      data-dock-hidden={hidden || undefined}
      inert={hidden}
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          aria-label={item.label}
          aria-current={
            view === item.id ||
            (item.id === "more" && ["settings", "patterns"].includes(view)) ||
            (item.id === "review" && ["insights", "coach"].includes(view))
              ? "page"
              : undefined
          }
          onClick={() => onSelect(item.id)}
        >
          <span className="nav-icon">
            <svg
              className="nav-legacy-svg"
              viewBox="0 0 24 24"
              width="23"
              height="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={item.path} />
            </svg>
            <span
              className="nav-stitch-icon"
              style={
                { "--nav-icon-url": `url("${item.iconUrl}")` } as CSSProperties
              }
              aria-hidden="true"
            />
            {item.id === "review" && running && (
              <i aria-label="Analysis running" />
            )}
          </span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
export function MoreNavigation({
  onSelect,
}: {
  onSelect: (view: MobileView) => void;
}) {
  const portrait = usePortraitPhone();
  return (
    <SurfacePanel className="more-page" aria-label="More destinations">
      <h1>More</h1>
      <div className="more-destinations">
        {(
          [
            {
              id: "patterns",
              title: "My Patterns",
              detail: "Recurring weaknesses across saved games.",
            },
            {
              id: "settings",
              title: "Settings",
              detail: "Engines, appearance, storage and backups.",
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            data-destination={item.id}
            onClick={() => onSelect(item.id)}
          >
            {portrait && (
              <i className="learn-row-icon">
                <GameIcon
                  name={item.id === "settings" ? "settings" : "analyse"}
                />
              </i>
            )}
            <strong>{item.title}</strong>
            <span>{item.detail}</span>
            <b aria-hidden="true">
              {portrait ? <GameIcon name="next" /> : "→"}
            </b>
          </button>
        ))}
      </div>
    </SurfacePanel>
  );
}
export function PageScrollFeedback({ view }: { view: MobileView }) {
  const [progress, setProgress] = useState(0);
  const pending = useRef(0);
  useEffect(() => {
    const update = () => {
      pending.current = 0;
      const total = document.documentElement.scrollHeight - innerHeight;
      setProgress(
        total > 0 ? Math.max(0, Math.min(100, (scrollY / total) * 100)) : 0,
      );
    };
    const schedule = () => {
      if (!pending.current) pending.current = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
      cancelAnimationFrame(pending.current);
      pending.current = 0;
    };
  }, [view]);
  return (
    <div
      className="mobile-scroll-feedback"
      role="progressbar"
      aria-label="Page scroll progress"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${progress}%` }} />
    </div>
  );
}
export function TouchSettings({
  value,
  onChange,
  onInstall,
}: {
  value: TouchPreferences;
  onChange: (value: TouchPreferences) => void;
  onInstall?: () => void;
}) {
  return (
    <section className="panel touch-settings" aria-label="Touch preferences">
      <p className="eyebrow">MAKE IT YOURS</p>
      <h2>Touch & comfort</h2>
      <label className="preference-row">
        <span>
          <strong>Move sounds</strong>
          <small>
            A soft wooden click when replaying moves. Turn off for silent
            review.
          </small>
        </span>
        <input
          type="checkbox"
          checked={value.sounds}
          onChange={(e) => onChange({ ...value, sounds: e.target.checked })}
        />
      </label>
      <label className="preference-row">
        <span>
          <strong>Haptic move ticks</strong>
          <small>
            A short vibration as the move dial advances, on supported devices.
            Off by default.
          </small>
        </span>
        <input
          type="checkbox"
          checked={value.haptics}
          onChange={(e) => onChange({ ...value, haptics: e.target.checked })}
        />
      </label>
      <label className="preference-row">
        <span>
          <strong>Reduce animations</strong>
          <small>
            Keep navigation and move feedback still. Your device’s motion
            preference is also respected.
          </small>
        </span>
        <input
          type="checkbox"
          checked={value.reducedMotion}
          onChange={(e) =>
            onChange({ ...value, reducedMotion: e.target.checked })
          }
        />
      </label>
      <label className="preference-row">
        <span>
          <strong>Auto-hide navigation bar</strong>
          <small>
            Slide the ChessLens title bar and bottom navigation away while
            scrolling moves or typing, and reveal them when scrolling back up.
          </small>
        </span>
        <input
          type="checkbox"
          checked={value.autoHideDock}
          onChange={(e) =>
            onChange({ ...value, autoHideDock: e.target.checked })
          }
        />
      </label>
      {onInstall && (
        <button className="primary" onClick={onInstall}>
          Install ChessLens
        </button>
      )}
      <p className="muted">
        Preferences stay in this browser. Import games in Games, analyse in
        Review, and explore the summary in Insights.
      </p>
    </section>
  );
}

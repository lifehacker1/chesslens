import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useHistoryBack } from "./appHistory";
import { GameIcon } from "./GameIcon";
import { LearnHeading } from "./LearnHeading";

// Keep the classroom mounted so a trip to the list retains the current exercise.
export function useLessonNavigation(visible: boolean, restore?: object) {
  const [studying, setStudying] = useState(!!restore);
  const position = useRef<{ id: string; scroll: number } | null>(null);
  const back = () => setStudying(false);
  useHistoryBack(visible && studying, back, 3);
  useLayoutEffect(() => {
    if (restore) setStudying(true);
  }, [restore]);
  useLayoutEffect(() => {
    if (!visible) return;
    if (studying) {
      window.scrollTo(0, 0);
      document
        .querySelector<HTMLElement>(
          ".learning-hub .learn-detail-heading h1:not([hidden] h1)",
        )
        ?.focus({ preventScroll: true });
    } else if (position.current) {
      const { id, scroll } = position.current;
      // Native Back restores the browser's sentinel scroll after popstate.
      // Apply our list position once that restoration has finished.
      const frame = requestAnimationFrame(() => {
        window.scrollTo({ top: scroll, behavior: "instant" });
        document
          .getElementById("lesson-row-" + id)
          ?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [studying, visible]);
  return {
    studying,
    back,
    open(id: string) {
      position.current = { id, scroll: window.scrollY };
      setStudying(true);
    },
  };
}

export function LessonList({
  title,
  onBack,
  options,
  onSelect,
  children,
  current,
  progress,
}: {
  title: string;
  onBack: () => void;
  options: { id: string; title: string; detail: string; completed?: boolean }[];
  onSelect: (id: string) => void;
  children?: ReactNode;
  current?: string;
  progress?: string;
}) {
  return (
    <div className="lesson-catalogue">
      <LearnHeading title={title} back="Back to Learn" onBack={onBack} />
      {children}
      {progress && <p className="lesson-progress">{progress}</p>}
      <div className="lesson-rows" role="group" aria-label={title + " list"}>
        {options.map(({ id, title, detail, completed }, i) => (
          <button
            type="button"
            key={id}
            className="lesson-row"
            id={"lesson-row-" + id}
            aria-current={current === id || undefined}
            onClick={() => onSelect(id)}
          >
            <span
              className="learn-row-icon"
              aria-hidden={!completed}
              aria-label={completed ? "Completed" : undefined}
            >
              {completed ? "✓" : String(i + 1).padStart(2, "0")}
            </span>
            <span>
              {title}
              <small>{detail}</small>
            </span>
            <GameIcon name="next" />
          </button>
        ))}
      </div>
    </div>
  );
}

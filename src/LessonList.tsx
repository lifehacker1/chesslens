import { ListNumber } from "./ListNumber";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useHistoryBack } from "./appHistory";
import { GameIcon } from "./GameIcon";
import { LearnHeading } from "./LearnHeading";

// Restore after the browser has finished applying its own popstate scroll.
export function useListReturn(active: boolean) {
  const saved = useRef<{ id: string; scroll: number } | null>(null);
  useLayoutEffect(() => {
    if (!active || !saved.current) return;
    const { id, scroll } = saved.current;
    const frame = requestAnimationFrame(() => {
      saved.current = null;
      const row = document.getElementById(id);
      if (!row) return;
      window.scrollTo({ top: scroll, behavior: "instant" });
      row.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return (id: string) => {
    saved.current = { id, scroll: window.scrollY };
  };
}

// Keep the classroom mounted so a trip to the list retains the current exercise.
export function useLessonNavigation(
  visible: boolean,
  restore?: object,
  priority = 3,
) {
  const [studying, setStudying] = useState(!!restore);
  const remember = useListReturn(visible && !studying);
  const back = () => setStudying(false);
  useHistoryBack(visible && studying, back, priority);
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
    }
  }, [studying, visible]);
  return {
    studying,
    back,
    open(id: string) {
      remember("lesson-row-" + id);
      setStudying(true);
    },
  };
}

export function LessonList({
  title,
  back = "Back to Learn",
  onBack,
  options,
  onSelect,
  children,
  current,
  progress,
}: {
  title: string;
  back?: string;
  onBack: () => void;
  options: {
    id: string;
    title: string;
    detail?: string;
    completed?: boolean;
  }[];
  onSelect: (id: string) => void;
  children?: ReactNode;
  current?: string;
  progress?: string;
}) {
  return (
    <div className="lesson-catalogue">
      <LearnHeading title={title} back={back} onBack={onBack} />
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
            <ListNumber position={i + 1} total={options.length} />
            <span>
              {title}
              {completed && (
                <span
                  className="lesson-check"
                  role="img"
                  aria-label="Completed"
                >
                  ✓
                </span>
              )}
              {detail && <small>{detail}</small>}
            </span>
            <GameIcon name="next" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function NextActivity({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="lesson-next" onClick={onClick}>
      Next · {label}
      <GameIcon name="next" />
    </button>
  );
}

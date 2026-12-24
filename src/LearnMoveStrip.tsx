import { useLayoutEffect, useRef } from "react";

export function LearnMoveStrip({
  labels,
  index,
  first,
  onNavigate,
}: {
  labels: readonly string[];
  index: number;
  first: number;
  onNavigate: (index: number) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const programmatic = useRef(false);
  const center = (el: HTMLDivElement, target: number) => {
    const card = el.children[target - first] as HTMLElement | undefined;
    if (card && el.clientWidth > 0) {
      const delta =
        card.getBoundingClientRect().left +
        card.offsetWidth / 2 -
        el.getBoundingClientRect().left -
        el.clientWidth / 2;
      if (Math.abs(delta) > 0.5) {
        programmatic.current = true;
        el.scrollLeft += delta;
        requestAnimationFrame(() => {
          programmatic.current = false;
        });
      }
    }
  };
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    center(el, index);
    const resize = new ResizeObserver(() => center(el, index));
    resize.observe(el);
    return () => {
      resize.disconnect();
      clearTimeout(timer.current);
    };
  }, [index, first, labels.length]);
  return (
    <div className="learn-move-strip">
      <span className="learn-move-marker" aria-hidden="true" />
      <div
        className="learn-move-track"
        ref={track}
        role="group"
        aria-label="Scrollable moves"
        onScroll={() => {
          if (programmatic.current) return;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            const el = track.current;
            if (!el || !el.clientWidth) return;
            const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
            let nearest = index,
              distance = Infinity;
            Array.from(el.children).forEach((child, i) => {
              const rect = child.getBoundingClientRect();
              const diff = Math.abs(rect.left + rect.width / 2 - middle);
              if (diff < distance) {
                distance = diff;
                nearest = i + first;
              }
            });
            if (nearest !== index) onNavigate(nearest);
            else if (distance > 1) center(el, index);
          }, 150);
        }}
        onKeyDown={(event) => {
          const next = (
            {
              ArrowLeft: index - 1,
              ArrowRight: index + 1,
              Home: first,
              End: first + labels.length - 1,
            } as Record<string, number>
          )[event.key];
          if (next === undefined) return;
          event.preventDefault();
          const target = Math.max(
            first,
            Math.min(first + labels.length - 1, next),
          );
          onNavigate(target);
          (
            track.current?.children[target - first] as HTMLElement | undefined
          )?.focus({ preventScroll: true });
        }}
      >
        {labels.map((label, i) => (
          <button
            type="button"
            className="learn-move-chip"
            key={i}
            data-learn-ply={i + first}
            aria-current={i + first === index ? "step" : undefined}
            tabIndex={i + first === index ? 0 : -1}
            onClick={() => onNavigate(i + first)}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="learn-move-announcement" aria-live="polite">
        {labels[index - first]}
      </span>
    </div>
  );
}

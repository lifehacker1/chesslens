import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { readPreferences, touchTick } from "./MobileShell";
import { LearnMoveStrip } from "./LearnMoveStrip";
import { BoardStep, BoardTools } from "./ReplayNavigation";
import { ActionGroup } from "./uiPrimitives";

const MaxBoardContext = createContext<(() => void) | null>(null);

export type LearnBoardNavigation = {
  index: number;
  first?: number;
  last: number;
  onNavigate: (index: number) => void;
  labels?: readonly string[];
  keyPositions?: ReadonlyArray<{ index: number; label: string }>;
  unit?: "move" | "position" | "lesson";
};

export function LearnBoardControls({
  flipped,
  onFlip,
  onReview,
  play,
  navigation,
}: {
  flipped: boolean;
  onFlip: () => void;
  onReview?: () => void;
  play?: { run: () => void; disabled?: boolean };
  navigation?: LearnBoardNavigation;
}) {
  const expand = useContext(MaxBoardContext);
  const first = navigation?.first ?? 0;
  const unit = navigation?.unit ?? "move";
  const haptics = readPreferences().haptics;
  const navigate = (index: number) => {
    if (!navigation || navigation.index === index) return;
    touchTick(haptics);
    navigation.onNavigate(index);
  };
  return (
    <div
      className="navigation replay-navigation board-controls learn-board-navigation"
      role="group"
      aria-label="Board controls"
    >
      {navigation && (
        <>
          <BoardStep
            direction="previous"
            label={`Previous ${unit}`}
            disabled={navigation.index <= first}
            onStep={() => navigate(navigation.index - 1)}
          />
          {navigation.labels && (
            <LearnMoveStrip
              labels={navigation.labels}
              index={navigation.index}
              first={first}
              onNavigate={navigate}
            />
          )}
          <BoardStep
            direction="next"
            label={`Next ${unit}`}
            disabled={navigation.index >= navigation.last}
            onStep={() => navigate(navigation.index + 1)}
          />
        </>
      )}
      <BoardTools haptics={haptics}>
        {(run) => (
          <>
            {onReview && (
              <button type="button" onClick={() => run(onReview)}>
                Open in Game Review
              </button>
            )}
            {play && (
              <button
                type="button"
                disabled={play.disabled}
                onClick={() => run(play.run)}
              >
                Play from this position
              </button>
            )}
            {navigation && (
              <>
                <button
                  disabled={navigation.index <= first}
                  aria-label="First position"
                  onClick={() => run(() => navigation.onNavigate(first))}
                >
                  ⇤ First position
                </button>
                <button
                  disabled={navigation.index >= navigation.last}
                  onClick={() =>
                    run(() => navigation.onNavigate(navigation.last))
                  }
                >
                  ⇥ Last position
                </button>
              </>
            )}
            {expand && (
              <button type="button" onClick={() => run(expand)}>
                Max board view
              </button>
            )}
            {navigation?.keyPositions?.map(({ index, label }) => (
              <button
                type="button"
                key={index}
                disabled={navigation.index === index}
                onClick={() => run(() => navigation.onNavigate(index))}
              >
                Key position: {label}
              </button>
            ))}
            <button
              onClick={() => run(onFlip)}
              aria-pressed={flipped}
              aria-label="Flip board"
            >
              ↻ Flip board
            </button>
          </>
        )}
      </BoardTools>
    </div>
  );
}

// All playable Learn boards use the same board → toolbar → optional context order.
export function LearnBoardPanel({
  children,
  comparison = false,
  expandable = false,
  label,
}: {
  children: ReactNode;
  comparison?: boolean;
  expandable?: boolean;
  label?: string;
}) {
  const [max, setMax] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const exitMax = () => {
    setMax(false);
    requestAnimationFrame(() =>
      panel.current?.querySelector("summary")?.focus({ preventScroll: true }),
    );
  };
  useLayoutEffect(() => {
    if (!max) return;
    panel.current?.showPopover?.();
    exit.current?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        panel.current?.querySelector("details[open]")
      )
        return;
      event.preventDefault();
      exitMax();
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [max]);
  return (
    <MaxBoardContext.Provider
      value={expandable && !max ? () => setMax(true) : null}
    >
      <div
        ref={panel}
        popover={max ? "manual" : undefined}
        className={`learn-board-layout${comparison ? " learn-board-comparison" : ""}${max ? " learn-board-max" : ""}`}
        role={label ? "group" : undefined}
        aria-label={label}
      >
        {max && (
          <button
            type="button"
            className="learn-max-exit"
            onClick={exitMax}
            ref={exit}
          >
            Exit Max board
          </button>
        )}
        {children}
      </div>
    </MaxBoardContext.Provider>
  );
}

export function LearnExerciseActions({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <ActionGroup
      className="learn-exercise-actions board-controls"
      aria-label={label}
    >
      {children}
    </ActionGroup>
  );
}

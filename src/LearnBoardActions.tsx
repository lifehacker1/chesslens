import type { ReactNode } from "react";
import { GameIcon } from "./GameIcon";
import { BoardStep, BoardTools } from "./ReplayNavigation";
import { ActionButton, ActionGroup } from "./uiPrimitives";

export function ReviewGameAction({
  onClick,
  label = "Open in Review",
  className,
}: {
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <ActionButton onClick={onClick} className={className}>
      <GameIcon name="analyse" /> {label}
    </ActionButton>
  );
}

export type LearnBoardNavigation = {
  index: number;
  first?: number;
  last: number;
  onNavigate: (index: number) => void;
  unit?: "move" | "position" | "lesson";
};

export function LearnBoardControls({
  flipped,
  onFlip,
  onReview,
  navigation,
}: {
  flipped: boolean;
  onFlip: () => void;
  onReview?: () => void;
  navigation?: LearnBoardNavigation;
}) {
  const first = navigation?.first ?? 0;
  const unit = navigation?.unit ?? "move";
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
            onStep={() => navigation.onNavigate(navigation.index - 1)}
          />
          <BoardStep
            direction="next"
            label={`Next ${unit}`}
            disabled={navigation.index >= navigation.last}
            onStep={() => navigation.onNavigate(navigation.index + 1)}
          />
        </>
      )}
      {onReview && (
        <ReviewGameAction onClick={onReview} className="learn-board-review" />
      )}
      <BoardTools>
        {(run) => (
          <>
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
  label,
}: {
  children: ReactNode;
  comparison?: boolean;
  label?: string;
}) {
  return (
    <div
      className={
        comparison
          ? "learn-board-layout learn-board-comparison"
          : "learn-board-layout"
      }
      role={label ? "group" : undefined}
      aria-label={label}
    >
      {children}
    </div>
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

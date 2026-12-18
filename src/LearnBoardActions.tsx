import { GameIcon } from "./GameIcon";
import { BoardStep, BoardTools } from "./ReplayNavigation";
import { ActionButton } from "./uiPrimitives";

export function ReviewGameAction({
  onClick,
  label = "Open in Review",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <ActionButton onClick={onClick}>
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
      {onReview && <ReviewGameAction onClick={onReview} />}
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

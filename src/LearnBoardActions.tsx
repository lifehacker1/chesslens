import { GameIcon } from "./GameIcon";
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

export function FlipStudyBoardAction({
  onFlip,
  flipped,
}: {
  onFlip: () => void;
  flipped: boolean;
}) {
  return (
    <ActionButton
      aria-label="Flip board"
      title="Flip board"
      aria-pressed={flipped}
      onClick={onFlip}
    >
      <GameIcon name="refresh" />
    </ActionButton>
  );
}

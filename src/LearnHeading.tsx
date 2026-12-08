import { GameIcon } from "./GameIcon";
import { ActionButton } from "./uiPrimitives";

export function LearnHeading({
  title,
  back,
  onBack,
  detail,
}: {
  title: string;
  back: string;
  onBack: () => void;
  detail?: string;
}) {
  return (
    <div className="learn-detail-heading">
      <ActionButton aria-label={back} onClick={onBack}>
        <GameIcon name="previous" />
      </ActionButton>
      <h1 tabIndex={-1}>{title}</h1>
      {detail && <span>{detail}</span>}
    </div>
  );
}

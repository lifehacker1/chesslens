import type { Move } from "chess.js";
import { StudyBoard } from "./StudyBoard";
import { GameIcon } from "./GameIcon";
import { ActionButton, ActionGroup } from "./uiPrimitives";

export function moveLabel(move: Move) {
  return `${move.before.split(" ")[5]}${move.color === "w" ? "." : "…"} ${move.san}`;
}

export function MasterGameReplay({
  moves,
  fens,
  ply,
  onPly,
  label,
}: {
  moves: readonly Move[];
  fens: readonly string[];
  ply: number;
  onPly: (ply: number) => void;
  label: string;
}) {
  const move = moves[ply - 1];
  return (
    <>
      <StudyBoard fen={fens[ply]} last={move} label={label} />
      <ActionGroup
        className="learn-replay-controls"
        aria-label={`${label} navigation`}
      >
        <span className="learn-replay-status" aria-live="polite">
          {move ? moveLabel(move) : "Starting position"} · {ply}/{moves.length}{" "}
          plies
        </span>
        <div className="learn-replay-buttons">
          <ActionButton onClick={() => onPly(0)} disabled={ply === 0}>
            First
          </ActionButton>
          <ActionButton
            aria-label="Previous"
            onClick={() => onPly(ply - 1)}
            disabled={ply === 0}
          >
            <GameIcon name="previous" />
          </ActionButton>
          <ActionButton
            aria-label="Next"
            onClick={() => onPly(ply + 1)}
            disabled={ply === moves.length}
          >
            <GameIcon name="next" />
          </ActionButton>
          <ActionButton
            onClick={() => onPly(moves.length)}
            disabled={ply === moves.length}
          >
            Last
          </ActionButton>
        </div>
      </ActionGroup>
    </>
  );
}

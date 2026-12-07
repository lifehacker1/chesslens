import type { Move } from "chess.js";
import { StudyBoard } from "./StudyBoard";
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
      <ActionGroup aria-label={`${label} navigation`}>
        <ActionButton onClick={() => onPly(0)} disabled={ply === 0}>
          First
        </ActionButton>
        <ActionButton onClick={() => onPly(ply - 1)} disabled={ply === 0}>
          Previous
        </ActionButton>
        <ActionButton
          onClick={() => onPly(ply + 1)}
          disabled={ply === moves.length}
        >
          Next
        </ActionButton>
        <ActionButton
          onClick={() => onPly(moves.length)}
          disabled={ply === moves.length}
        >
          Last
        </ActionButton>
      </ActionGroup>
      <p aria-live="polite">
        {move ? moveLabel(move) : "Starting position"} · {ply}/{moves.length}{" "}
        plies
      </p>
    </>
  );
}

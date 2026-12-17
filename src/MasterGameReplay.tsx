import type { Move } from "chess.js";
import { useState } from "react";
import { StudyBoard } from "./StudyBoard";
import { ActionGroup } from "./uiPrimitives";
import { LearnBoardControls } from "./LearnBoardActions";

export function moveLabel(move: Move) {
  return `${move.before.split(" ")[5]}${move.color === "w" ? "." : "…"} ${move.san}`;
}

export function MasterGameReplay({
  moves,
  fens,
  ply,
  onPly,
  label,
  onReview,
}: {
  moves: readonly Move[];
  fens: readonly string[];
  ply: number;
  onPly: (ply: number) => void;
  label: string;
  onReview: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const move = moves[ply - 1];
  return (
    <>
      <StudyBoard fen={fens[ply]} last={move} label={label} flipped={flipped} />
      <ActionGroup
        className="learn-replay-controls"
        aria-label={`${label} navigation`}
      >
        <span className="learn-replay-status" aria-live="polite">
          {move ? moveLabel(move) : "Starting position"} · {ply}/{moves.length}{" "}
          plies
        </span>
        <LearnBoardControls
          flipped={flipped}
          onFlip={() => setFlipped(!flipped)}
          onReview={onReview}
          navigation={{ index: ply, last: moves.length, onNavigate: onPly }}
        />
        <div className="learn-replay-actions">
          <select
            aria-label="Jump to move"
            value={ply}
            onChange={(event) => onPly(Number(event.target.value))}
          >
            <option value={0}>Starting position</option>
            {moves.map((item, index) => (
              <option key={index + 1} value={index + 1}>
                {moveLabel(item)}
              </option>
            ))}
          </select>
        </div>
      </ActionGroup>
    </>
  );
}

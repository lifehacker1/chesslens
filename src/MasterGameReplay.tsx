import type { Move } from "chess.js";
import { useState } from "react";
import { StudyBoard } from "./StudyBoard";
import { LearnBoardControls, LearnBoardPanel } from "./LearnBoardActions";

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
  keyPositions,
  play,
}: {
  moves: readonly Move[];
  fens: readonly string[];
  ply: number;
  onPly: (ply: number) => void;
  label: string;
  onReview: () => void;
  play?: { run: () => void; disabled?: boolean };
  keyPositions?: ReadonlyArray<{ index: number; label: string }>;
}) {
  const [flipped, setFlipped] = useState(false);
  const move = moves[ply - 1];
  return (
    <LearnBoardPanel expandable label={`${label} navigation`}>
      <StudyBoard fen={fens[ply]} last={move} label={label} flipped={flipped} />
      <LearnBoardControls
        flipped={flipped}
        onFlip={() => setFlipped(!flipped)}
        onReview={onReview}
        play={play}
        navigation={{
          index: ply,
          last: moves.length,
          onNavigate: onPly,
          labels: ["Start", ...moves.map(moveLabel)],
          keyPositions,
        }}
      />
    </LearnBoardPanel>
  );
}

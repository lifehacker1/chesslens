import type { Color } from "chess.js";
import "./game-winner.css";

export function GameWinner({
  result,
  side,
}: {
  result: string | undefined;
  side: Color;
}) {
  if (result !== (side === "w" ? "1-0" : "0-1")) return null;
  return (
    <svg
      className="game-winner"
      role="img"
      aria-label="Winner"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 4h10v6a5 5 0 0 1-10 0V4ZM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 0h8" />
    </svg>
  );
}

export function GamePlayers({
  white,
  black,
  result,
}: {
  white: string;
  black: string;
  result?: string;
}) {
  return (
    <>
      <span className="game-result-player">
        {white}
        <GameWinner result={result} side="w" />
      </span>
      {" vs "}
      <span className="game-result-player">
        {black}
        <GameWinner result={result} side="b" />
      </span>
    </>
  );
}

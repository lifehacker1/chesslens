/** Algebraic square colour, independent of which player is at the bottom. */
export function isDarkSquare(square: string): boolean {
  return (square.charCodeAt(0) + Number(square[1])) % 2 === 0;
}

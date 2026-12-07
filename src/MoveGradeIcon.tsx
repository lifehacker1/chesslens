import type { Grade } from "./game";

const paths: Record<Grade, string> = {
  Brilliant: "M3 9l4-5h10l4 5-9 11z M3 9h18 M9 9l3 11 3-11-3-5z",
  Great: "M13 3 5 13h6l-1 8 9-11h-6z",
  Best: "m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  Excellent: "m3 12 4 4 8-8 M12 15l1 1 8-8",
  Good: "m5 12 4 4L19 6",
  Inaccuracy: "M3 12h4l3-5 4 10 3-5h4",
  Mistake:
    "M10.4 4.5 3.5 17a1.5 1.5 0 0 0 1.3 2.2h14.4a1.5 1.5 0 0 0 1.3-2.2L13.6 4.5a1.8 1.8 0 0 0-3.2 0z M12 9v4m0 3h.01",
  Blunder: "M8 3h8l5 5v8l-5 5H8l-5-5V8z M9 9l6 6m0-6-6 6",
  Miss: "M16.4 20a9 9 0 1 1 4.3-11 M12 8a4 4 0 1 0 0 8 M15 15l6-6m-1 0h1v4",
};

export function MoveGradeIcon({ grade }: { grade: Grade }) {
  return (
    <svg
      className="move-grade-icon"
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[grade]} />
    </svg>
  );
}

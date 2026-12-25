import "./list-number.css";

// Presentation only. Row keys and navigation always use stable content IDs.
export function ListNumber({
  position,
  total = position,
}: {
  position: number;
  total?: number;
}) {
  return (
    <span
      className="list-number"
      aria-hidden="true"
      style={{ minWidth: Math.max(2, String(total).length) + "ch" }}
    >
      {String(position).padStart(2, "0")}
    </span>
  );
}

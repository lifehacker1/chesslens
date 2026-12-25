import type { ChessComGame } from "./chesscom";
import { dateGroupLabel, type MonthCoverage } from "./chesscomDateIndex";
import { monthActivity } from "./chesscomActivity";

export function ChesscomActivityCalendar({
  coverage,
  games,
  open,
  day,
  onToggle,
  onDay,
  disabled,
  inline = false,
}: {
  coverage: MonthCoverage;
  games: ChessComGame[];
  open: boolean;
  day: string;
  onToggle: () => void;
  onDay: (day: string) => void;
  disabled: boolean;
  inline?: boolean;
}) {
  const activity = monthActivity(
    coverage.month,
    games,
    !coverage.failed.length && coverage.invalid === 0,
  );
  const label = dateGroupLabel(coverage.month, true);
  return (
    <div className="chesscom-activity">
      <div className="activity-heading">
        {!inline && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls="chesscom-activity-panel"
            onClick={onToggle}
          >
            Activity calendar {open ? "▴" : "▾"}
          </button>
        )}
        {day && (
          <button type="button" disabled={disabled} onClick={() => onDay("")}>
            Clear day · {dateGroupLabel(day, false)}
          </button>
        )}
      </div>
      <div id="chesscom-activity-panel" hidden={!inline && !open}>
        {!inline && <h3>{label}</h3>}
        {(!inline ||
          activity.knownGames !== coverage.games.length ||
          !activity.complete) && (
          <p className="activity-caption">
            {activity.knownGames} dated matching{" "}
            {activity.knownGames === 1 ? "game" : "games"} · local finish dates.
            {activity.undated > 0 &&
              ` ${activity.undated} undated (not assigned to a day).`}
            {!activity.complete &&
              " Counts may be incomplete; ? means unknown, ≥ means at least."}
          </p>
        )}
        <ActivityGrid
          activity={activity}
          label={label + " activity days"}
          day={day}
          disabled={disabled}
          onDay={onDay}
        />
        <p className="activity-caption">
          {inline
            ? "Tap a day to filter · Local finish dates"
            : "Day counts: 0, 1, 2–4, 5–9, 10+ use increasing color intensity. Tap a day to filter the list and its actions."}
        </p>
      </div>
    </div>
  );
}

function ActivityGrid({
  activity,
  label,
  day,
  disabled,
  onDay,
}: {
  activity: ReturnType<typeof monthActivity>;
  label: string;
  day: string;
  disabled: boolean;
  onDay: (day: string) => void;
}) {
  return (
    <div className="activity-grid" role="group" aria-label={label}>
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((weekday) => (
        <span key={weekday} className="activity-weekday" aria-hidden="true">
          {weekday}
        </span>
      ))}
      {Array.from({ length: activity.leading }, (_, i) => (
        <span key={"blank" + i} aria-hidden="true" />
      ))}
      {activity.cells.map((cell) => {
        const countLabel = cell.count
          ? `${cell.complete ? "" : "at least "}${cell.count} ${cell.count === 1 ? "game" : "games"}`
          : cell.complete
            ? "0 games"
            : "unknown game count";
        return (
          <button
            type="button"
            key={cell.key}
            className="activity-day"
            data-date={cell.key}
            data-intensity={cell.intensity}
            aria-label={`${dateGroupLabel(cell.key, false)}: ${countLabel}`}
            aria-pressed={day === cell.key}
            disabled={disabled || (!cell.count && day !== cell.key)}
            onClick={() => onDay(day === cell.key ? "" : cell.key)}
          >
            <span>{cell.day}</span>
            <span className="activity-count">
              {cell.count
                ? `${cell.complete ? "" : "≥"}${cell.count}`
                : cell.complete
                  ? "0"
                  : "?"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
export function CachedChesscomActivityCalendar({
  month,
  summary,
}: {
  month: string;
  summary: ReturnType<typeof monthActivity>;
}) {
  return (
    <div className="chesscom-activity" aria-label="Saved activity summary">
      <p className="activity-caption">
        Saved activity · {summary.knownGames} dated{" "}
        {summary.knownGames === 1 ? "game" : "games"}.
        {summary.undated > 0 &&
          ` ${summary.undated} undated (not assigned to a day).`}
        {summary.complete ? "" : " Counts may be incomplete; ? means unknown."}{" "}
        Game scores are available when loaded or saved separately.
      </p>
      <ActivityGrid
        activity={summary}
        label={dateGroupLabel(month, true) + " saved activity days"}
        day=""
        disabled
        onDay={() => {}}
      />
    </div>
  );
}

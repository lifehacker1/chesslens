import { useHistoryBack } from "./appHistory";
import { GameIcon } from "./GameIcon";
import { activityYearTotals } from "./calendarActivity";
import { CachedChesscomActivityCalendar } from "./ChesscomActivityCalendar";
import { dateGroupLabel } from "./chesscomDateIndex";
import type { useChesscomDateBrowse } from "./useChesscomDateBrowse";
import "./archive-calendar.css";

type Archive = ReturnType<typeof useChesscomDateBrowse>;
export function ArchiveCalendar({
  archive: a,
  exit,
  locked,
}: {
  archive: Archive;
  exit: () => void;
  locked: boolean;
}) {
  const { year, selected, coverage } = a;
  const years = [...new Set(a.options.map((m) => m.slice(0, 4)))];
  const month = year && selected.startsWith(year + "-") ? selected : "";
  function back() {
    if (locked) return;
    if (!year) exit();
    else {
      const selector = month
        ? '[data-month="' + month + '"]'
        : '[data-year="' + year + '"]';
      a.showYear(month ? year : "");
      requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>(selector)?.focus(),
      );
    }
  }
  useHistoryBack(true, back, 2);
  const months = (y: string) =>
    Array.from(
      { length: 12 },
      (_, i) => y + "-" + String(i + 1).padStart(2, "0"),
    );
  const available = new Set(a.options);
  function stats(y: string) {
    const keys = months(y).filter((k) => available.has(k));
    const { fetched, dated, unplaced } = activityYearTotals(keys, a.summaries);
    const missing = fetched < keys.length;
    const progress = fetched + " / " + keys.length + " months loaded";
    const count = dated + (dated === 1 ? " game" : " games");
    return {
      missing,
      label: unplaced
        ? progress + " · " + dated + " dated · " + unplaced + " unplaced"
        : missing
          ? progress
          : count,
    };
  }
  const max = Math.max(
    1,
    ...Object.values(a.summaries).map((s) => s.knownGames),
  );
  const today = new Date();
  const current = today.getFullYear() * 12 + today.getMonth();
  return (
    <section className="archive-browser" aria-label="Game activity">
      <div className="archive-path">
        <button
          aria-label="Back from activity"
          onClick={back}
          disabled={locked}
        >
          <GameIcon name="previous" />
        </button>
        {!year ? (
          <strong>Activity</strong>
        ) : (
          <>
            <button disabled={locked} onClick={() => a.showYear("")}>
              Years
            </button>{" "}
            ›{" "}
            {month ? (
              <>
                <button disabled={locked} onClick={back}>
                  {year}
                </button>{" "}
                ›{" "}
                <strong>
                  {new Date(+year, +month.slice(5) - 1, 1).toLocaleString(
                    undefined,
                    { month: "short" },
                  )}
                </strong>
              </>
            ) : (
              <strong>{year}</strong>
            )}
          </>
        )}
      </div>
      {a.error && <p role="alert">{a.error}</p>}
      {a.storageWarning && <p role="status">{a.storageWarning}</p>}
      {!year && a.index && years.length > 0 && (
        <div className="year-total calendar-history-actions">
          <div>
            <strong>
              {a.missingSources
                ? `${a.missingSources} archive months remaining`
                : "History generated"}
            </strong>
            {a.lastGeneratedAt > 0 && (
              <small>
                {a.storageWarning
                  ? "Generated this session"
                  : "Saved on this device"}{" "}
                · Updated {new Date(a.lastGeneratedAt).toLocaleDateString()}
              </small>
            )}
          </div>
          {!a.busy &&
            (a.missingSources ? (
              <button disabled={locked} onClick={() => void a.fillAll()}>
                {a.lastGeneratedAt
                  ? "Resume all history"
                  : "Generate all history"}
              </button>
            ) : (
              <button disabled={locked} onClick={() => void a.refreshLatest()}>
                Refresh latest
              </button>
            ))}
        </div>
      )}
      {a.busy && (
        <p role="status">
          Loading {a.progress || "activity…"}{" "}
          <button
            onClick={() => {
              a.cancel();
              if (month) a.showYear(year);
            }}
          >
            Cancel
          </button>
        </p>
      )}
      {!a.index && !a.busy && (
        <p role="status">Enter a username and load archive months.</p>
      )}
      {a.index && !years.length && (
        <p role="status">No archive months for this account.</p>
      )}
      {!year &&
        years.map((y) => (
          <button
            className="year-choice"
            key={y}
            data-year={y}
            disabled={locked}
            onClick={() => a.showYear(y)}
          >
            <span>
              <strong>{y}</strong>
              <small>{stats(y).label}</small>
            </span>
            <span className="year-bars" aria-hidden="true">
              {months(y).map((k) => (
                <i
                  key={k}
                  data-unknown={available.has(k) && !a.summaries[k]?.complete}
                  style={{
                    height: Math.max(
                      2,
                      ((a.summaries[k]?.knownGames ?? 0) / max) * 32,
                    ),
                  }}
                />
              ))}
            </span>
            <GameIcon name="next" />
          </button>
        ))}
      {year && !month && (
        <>
          <div className="year-total" aria-live="polite">
            <strong>{stats(year).label}</strong>
            {stats(year).missing && !a.busy && (
              <button disabled={locked} onClick={() => void a.fillYear()}>
                Load year
              </button>
            )}
          </div>
          <div className="year-months">
            {months(year).map((k, i) => {
              const data = a.summaries[k],
                future = +year * 12 + i > current;
              const label = future
                ? "Future"
                : !available.has(k)
                  ? "No archive"
                  : !data
                    ? "Load"
                    : data.undated
                      ? (!data.archiveComplete ? "≥" : "") +
                        data.knownGames +
                        " dated · " +
                        data.undated +
                        " unplaced"
                      : (!data.complete ? "≥" : "") +
                        data.knownGames +
                        (data.knownGames === 1 ? " game" : " games");
              return (
                <button
                  key={k}
                  data-month={k}
                  disabled={locked || a.busy || future || !available.has(k)}
                  aria-label={dateGroupLabel(k, true) + " · " + label}
                  onClick={() => {
                    a.setActivityOpen(true);
                    void a.loadMonth(k);
                  }}
                >
                  <strong>
                    {new Date(+year, i, 1).toLocaleString(undefined, {
                      month: "short",
                    })}
                  </strong>
                  <small>{label}</small>
                  <span className="month-dots" aria-hidden="true">
                    {Array.from(
                      { length: new Date(+year, i + 1, 0).getDate() },
                      (_, d) => (
                        <i
                          key={d}
                          style={{
                            gridColumn:
                              d === 0
                                ? new Date(+year, i, 1).getDay() + 1
                                : undefined,
                          }}
                          data-level={
                            data?.cells[d]?.intensity ||
                            (!data?.complete && available.has(k)
                              ? "unknown"
                              : 0)
                          }
                        />
                      ),
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="activity-caption">
            All games · Local finish dates · Unplaced games have no finish date.
            Outlined days are unknown.
          </p>
        </>
      )}
      {month && coverage && (
        <p
          className="activity-caption archive-coverage"
          role={coverage.failed.length || coverage.invalid ? "alert" : "status"}
        >
          {coverage.games.length}{" "}
          {coverage.games.length === 1 ? "game" : "games"} loaded ·{" "}
          {dateGroupLabel(month, true)} ·{" "}
          {coverage.failed.length || coverage.invalid ? (
            <>
              Partial archive coverage.{" "}
              <button disabled={locked} onClick={() => void a.loadMonth(month)}>
                Retry month
              </button>
            </>
          ) : (
            "Complete archive fetch"
          )}
        </p>
      )}
      {month && a.summaries[month] && !a.busy && !coverage && (
        <CachedChesscomActivityCalendar
          month={month}
          summary={a.summaries[month]}
        />
      )}
      {month && !coverage && !a.busy && (
        <button disabled={locked} onClick={() => void a.loadMonth(month)}>
          Retry month
        </button>
      )}
    </section>
  );
}

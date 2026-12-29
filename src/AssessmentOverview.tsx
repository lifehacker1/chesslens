import { useEffect, useRef, useState } from "react";
import { assessmentOverview } from "./assessmentOverviewModel";
import { readScorecardAttempts } from "./learningStorage";
import { getPlaySession } from "./playStorage";
import { conversionForms, defenceForms } from "./conversionAssessment";
import {
  allAssessmentTracks,
  type DisplayScorecardTrack,
} from "./scorecardTracks";
import { ActionButton, StatusBanner } from "./uiPrimitives";

const labelFor = (track: DisplayScorecardTrack) =>
  allAssessmentTracks.find((item) => item.id === track)?.label ?? track;

/** This optional snapshot never starts a check or writes a result. */
export function AssessmentOverview({
  track,
  onTrack,
}: {
  track: DisplayScorecardTrack;
  onTrack: (track: DisplayScorecardTrack) => void;
}) {
  const [data, setData] = useState<ReturnType<
    typeof assessmentOverview
  > | null>(null);
  const [error, setError] = useState(false);
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  async function read() {
    const id = ++request.current;
    setData(null);
    setError(false);
    try {
      const [attempts, before, after, defenceBefore, defenceAfter] =
        await Promise.all([
          readScorecardAttempts(),
          getPlaySession(conversionForms[0].id),
          getPlaySession(conversionForms[1].id),
          getPlaySession(defenceForms[0].id),
          getPlaySession(defenceForms[1].id),
        ]);
      if (id === request.current)
        setData(
          assessmentOverview(attempts, [before, after], Date.now(), [
            defenceBefore,
            defenceAfter,
          ]),
        );
    } catch {
      if (id === request.current) setError(true);
    }
  }
  return (
    <details
      className="learn-disclosure assessment-overview"
      onToggle={(event) => {
        if (event.currentTarget.open) void read();
        else {
          request.current++;
          setData(null);
          setError(false);
        }
      }}
    >
      <summary>Assessment overview</summary>
      {error ? (
        <StatusBanner tone="alert">
          Could not read saved assessments.{" "}
          <ActionButton onClick={() => void read()}>
            Retry overview
          </ActionButton>
        </StatusBanner>
      ) : !data ? (
        <p role="status">Loading assessment overview…</p>
      ) : (
        <>
          {data.rows.map((row) => (
            <p key={row.track}>
              <strong>{labelFor(row.track)}</strong>
              <br />
              {row.text}
              {row.delayed && (
                <span className="muted">
                  <br />
                  Seven-day follow-up:{" "}
                  {row.delayed === "waiting" && row.availableAt !== undefined
                    ? `available ${new Date(row.availableAt).toLocaleString()}`
                    : row.delayed === "complete"
                      ? `${row.delayedScore} met the objective`
                      : row.delayed}
                </span>
              )}
            </p>
          ))}
          {data.next && (
            <>
              <p>
                <strong>Next assessment:</strong> {labelFor(data.next)}
                {data.next === track ? " (current track)" : ""}
              </p>
              {data.next !== track && (
                <ActionButton onClick={() => onTrack(data.next!)}>
                  Open {labelFor(data.next)} assessment
                </ActionButton>
              )}
            </>
          )}
          <p className="muted">
            These are small, separate checks. Counts show first moves meeting
            the objective, only after both forms. Timed conversion and defence
            are separate outcomes. No overall level or rating is inferred.
            Reopen for the latest results.
          </p>
        </>
      )}
    </details>
  );
}

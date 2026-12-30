import { useEffect, useState } from "react";
import { LearnHeading } from "./LearnHeading";
import { readAssessmentOverview } from "./assessmentOverviewReader";
import {
  nextPathwayAssessment,
  trainingStages,
  type AssessmentSnapshot,
  type TrainingDestination,
} from "./trainingPathwayModel";
import {
  allAssessmentTracks,
  type DisplayScorecardTrack,
} from "./scorecardTracks";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  SurfacePanel,
} from "./uiPrimitives";

const labelFor = (track: DisplayScorecardTrack) =>
  allAssessmentTracks.find((item) => item.id === track)?.label ?? track;

export function TrainingPathway({
  visible,
  onBack,
  onAssessment,
  onPractice,
}: {
  visible: boolean;
  onBack: () => void;
  onAssessment: (track: DisplayScorecardTrack) => void;
  onPractice: (destination: TrainingDestination) => void;
}) {
  const [snapshot, setSnapshot] = useState<AssessmentSnapshot | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    setSnapshot(null);
    setError(false);
    void readAssessmentOverview().then(
      (value) => {
        if (current) setSnapshot(value);
      },
      () => {
        if (current) setError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [visible, retry]);
  const next = snapshot && nextPathwayAssessment(snapshot);
  const unavailable = snapshot?.rows.some(
    (row) =>
      row.text === "History unavailable" || row.delayed === "unavailable",
  );
  return (
    <>
      <LearnHeading
        title="Training pathway"
        back="Back to Learn"
        onBack={onBack}
      />
      <SurfacePanel
        className="learning-card"
        aria-label="Recommended next step"
      >
        <h2>Your next step</h2>
        <p>
          Study, test, practise, retest. Choose any stage. These are curriculum
          goals, not earned levels or Elo ratings.
        </p>
        {error ? (
          <StatusBanner tone="alert">
            Could not read saved assessments. You can still open any training
            stage.{" "}
            <ActionButton onClick={() => setRetry((n) => n + 1)}>
              Retry pathway
            </ActionButton>
          </StatusBanner>
        ) : !snapshot ? (
          <p role="status">Loading saved assessment evidence…</p>
        ) : next ? (
          <>
            <p>
              <strong>Recommended next check:</strong> {labelFor(next)}
            </p>
            <ActionButton variant="primary" onClick={() => onAssessment(next)}>
              Open {labelFor(next)} check
            </ActionButton>
          </>
        ) : unavailable ? (
          <p>
            Some assessment evidence is unavailable. Open the relevant check to
            inspect its history.
          </p>
        ) : (
          <p>
            Available paired checks are recorded. Revisit the results, practise
            weak skills and complete any seven-day follow-up when due.
          </p>
        )}
      </SurfacePanel>
      {trainingStages.map((stage) => (
        <SurfacePanel
          key={stage.id}
          className="learning-card learn-lesson-frame"
          aria-label={stage.title}
        >
          <h2>{stage.title}</h2>
          <p>{stage.goal}</p>
          {stage.tracks.map((track) => {
            const row = snapshot?.rows.find((item) => item.track === track);
            return (
              <div key={track}>
                <p>
                  <strong>{labelFor(track)}</strong>
                  <br />
                  {row?.text ?? "Evidence not loaded"}
                  {row?.delayed && (
                    <span className="muted">
                      <br />
                      Seven-day follow-up:{" "}
                      {row.delayed === "waiting" &&
                      row.availableAt !== undefined
                        ? `available ${new Date(row.availableAt).toLocaleString()}`
                        : row.delayed === "complete"
                          ? `${row.delayedScore} met the objective`
                          : row.delayed}
                    </span>
                  )}
                </p>
                <ActionButton onClick={() => onAssessment(track)}>
                  Open {labelFor(track)} assessment
                </ActionButton>
              </div>
            );
          })}
          {stage.id === "master" && (
            <p className="muted">
              Choose Capablanca or Tal, then Timed rehearsal. Historical
              rehearsal is practice evidence, not an unseen mastery test.
            </p>
          )}
          <ActionGroup aria-label={`${stage.title} practice`}>
            {stage.practice.map((activity) => (
              <ActionButton
                key={activity.label}
                onClick={() => onPractice(activity.destination)}
              >
                {activity.label}
              </ActionButton>
            ))}
          </ActionGroup>
        </SurfacePanel>
      ))}
    </>
  );
}

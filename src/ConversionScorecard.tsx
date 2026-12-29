import { AssessmentOverview } from "./AssessmentOverview";
import { useEffect, useRef, useState } from "react";
import { LearnLessonFrame } from "./LearnLessonFrame";
import {
  ActionButton,
  ActionGroup,
  StatusBanner,
  TabStrip,
} from "./uiPrimitives";
import {
  conversionForms,
  conversionOutcome,
  newConversion,
  type ConversionForm,
} from "./conversionAssessment";
import {
  getPlaySession,
  savePlaySession,
  type PlaySession,
} from "./playStorage";
import {
  allAssessmentTracks,
  type DisplayScorecardTrack,
} from "./scorecardTracks";

export function ConversionScorecard({
  onBack,
  onTrack,
  onPlay,
  onTrain,
  visible,
}: {
  visible: boolean;
  onBack: () => void;
  onTrack: (track: DisplayScorecardTrack) => void;
  onPlay: (session: PlaySession) => void;
  onTrain: () => void;
}) {
  const [records, setRecords] = useState<(PlaySession | null)[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const saving = useRef(false);
  async function load() {
    try {
      const rows = await Promise.all(
        conversionForms.map((f) => getPlaySession(f.id)),
      );
      if (active.current) {
        setRecords(rows);
        setError("");
      }
    } catch {
      if (active.current)
        setError("Could not load saved assessments. Try again.");
    }
  }
  useEffect(() => {
    active.current = visible;
    if (visible) {
      setBusy(saving.current);
      void load();
    }
    return () => {
      active.current = false;
    };
  }, [visible]);
  const outcomes = records?.map((r, i) =>
    conversionOutcome(conversionForms[i], r),
  );
  const invalid =
    !!outcomes?.some((o) => o === "Invalid assessment record") ||
    !!(
      records?.[1] &&
      (!records[0] ||
        records[0].status === "in-progress" ||
        records[1].createdAt < records[0].updatedAt)
    );
  async function open(form: ConversionForm) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      const current = await getPlaySession(form.id);
      if (form.stage === "after") {
        const before = await getPlaySession(conversionForms[0].id);
        if (
          !before ||
          before.status === "in-progress" ||
          conversionOutcome(conversionForms[0], before) ===
            "Invalid assessment record"
        )
          throw Error("Complete the first check.");
      }
      const session = current ?? (await savePlaySession(newConversion(form)));
      if (conversionOutcome(form, session) === "Invalid assessment record")
        throw Error("Invalid assessment record.");
      if (active.current) onPlay(session);
    } catch {
      if (active.current) {
        await load();
        if (active.current)
          setError(
            "Could not open the assessment. Check saved games and retry.",
          );
      }
    } finally {
      saving.current = false;
      if (active.current) setBusy(false);
    }
  }
  return (
    <LearnLessonFrame
      title="Training scorecard"
      heading="Timed rook conversion"
      className="training-scorecard"
      onBack={onBack}
    >
      <TabStrip
        items={allAssessmentTracks}
        active="conversion"
        onSelect={onTrack}
        label="Assessment track"
        className="scorecard-track-strip"
      />
      <p>
        Convert a winning rook ending as White against Stockfish 19 Lite. Both
        checks use the same engine settings and a five-minute clock. Only
        checkmate counts as conversion.
      </p>
      {error && (
        <StatusBanner tone="alert">
          {error} <ActionButton onClick={() => void load()}>Retry</ActionButton>
        </StatusBanner>
      )}
      {!records ? (
        <p role="status">Loading scorecard…</p>
      ) : invalid ? (
        <StatusBanner tone="alert">
          Assessment history is incomplete or incompatible. No comparison is
          available.
        </StatusBanner>
      ) : (
        <>
          <div className="conversion-results">
            {conversionForms.map((form, i) => (
              <div key={form.id}>
                <h3>{i === 0 ? "Before" : "After"}</h3>
                <p>{outcomes?.[i]}</p>
              </div>
            ))}
          </div>
          <ActionGroup
            className="scorecard-assessment-actions"
            aria-label="Assessment actions"
          >
            {!records[0] || records[0].status === "in-progress" ? (
              <ActionButton
                variant="primary"
                disabled={busy}
                onClick={() => void open(conversionForms[0])}
              >
                {records[0] ? "Resume first check" : "Start first check"}
              </ActionButton>
            ) : (
              <>
                <ActionButton
                  variant="primary"
                  disabled={busy}
                  onClick={onTrain}
                >
                  Practise Lucena
                </ActionButton>
                {(!records[1] || records[1].status === "in-progress") && (
                  <ActionButton
                    disabled={busy}
                    onClick={() => void open(conversionForms[1])}
                  >
                    {records[1] ? "Resume second check" : "Start second check"}
                  </ActionButton>
                )}
              </>
            )}
          </ActionGroup>
          <p className="muted">
            Your attempts are saved in Games. Clocks pause when you leave.
            Practice is self-directed; these two positions are not an
            equal-difficulty test and results do not establish a rating or prove
            improvement.
          </p>
        </>
      )}
      {records && !busy && !error && (
        <AssessmentOverview track="conversion" onTrack={onTrack} />
      )}
    </LearnLessonFrame>
  );
}

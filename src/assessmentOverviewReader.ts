import { assessmentOverview } from "./assessmentOverviewModel";
import { readScorecardAttempts } from "./learningStorage";
import { getPlaySession } from "./playStorage";
import { conversionForms, defenceForms } from "./conversionAssessment";

/** Read only the bounded scorecard ledger and the four exact timed sessions. */
export async function readAssessmentOverview() {
  const [attempts, before, after, defenceBefore, defenceAfter] =
    await Promise.all([
      readScorecardAttempts(),
      getPlaySession(conversionForms[0].id),
      getPlaySession(conversionForms[1].id),
      getPlaySession(defenceForms[0].id),
      getPlaySession(defenceForms[1].id),
    ]);
  return assessmentOverview(attempts, [before, after], Date.now(), [
    defenceBefore,
    defenceAfter,
  ]);
}

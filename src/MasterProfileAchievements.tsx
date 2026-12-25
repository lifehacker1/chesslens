import { useState } from "react";
import { ActionButton } from "./uiPrimitives";
import { getMasterAchievements } from "./masterAchievements";

export function MasterProfileAchievements({ playerId }: { playerId: string }) {
  const [open, setOpen] = useState(false);
  const profile = getMasterAchievements(playerId);
  if (!profile) return null;
  const contentId = "master-achievements-" + playerId;
  return (
    <section
      className="master-profile-insights"
      aria-label="Selected achievements"
    >
      <ActionButton
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Hide selected achievements" : "Selected achievements"}
      </ActionButton>
      <div id={contentId} hidden={!open}>
        {open && (
          <div className="master-profile-insights-content">
            <h3>Selected achievements</h3>
            <p className="muted">
              Dated milestones, not a complete career record or current title
              status.
            </p>
            <ul className="master-achievements-list">
              {profile.achievements.map((achievement) => (
                <li key={achievement.year + ":" + achievement.label}>
                  <strong>
                    {achievement.year} · {achievement.label}
                  </strong>
                  {"detail" in achievement && achievement.detail && (
                    <p>{achievement.detail}</p>
                  )}
                  <a
                    href={achievement.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`FIDE source: ${achievement.year} ${achievement.label}`}
                  >
                    FIDE source
                  </a>
                </li>
              ))}
            </ul>
            <p className="muted">
              Playing style, strengths and weaknesses: not yet assessed.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

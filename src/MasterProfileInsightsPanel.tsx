import { useEffect, useState } from "react";
import { ActionButton } from "./uiPrimitives";
import {
  loadMasterProfileInsight,
  type MasterProfileInsight,
} from "./masterProfileInsights";

export function MasterProfileInsights({
  version,
  roster,
  playerId,
  active,
}: {
  version: string;
  roster: readonly { id: string; gameCount: number }[];
  playerId: string;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<MasterProfileInsight>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!active || !open || value) return;
    const controller = new AbortController();
    setFailed(false);
    void loadMasterProfileInsight(version, roster, playerId, controller.signal)
      .then((v) => {
        if (!controller.signal.aborted) setValue(v);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [active, open, value, version, roster, playerId, retry]);
  return (
    <section className="master-profile-insights">
      <ActionButton aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? "Hide collected-game insights" : "Collected-game insights"}
      </ActionButton>
      {open && (
        <div className="master-profile-insights-content">
          {failed ? (
            <>
              <p role="status">
                Insights unavailable. Game browsing is unaffected.
              </p>
              <ActionButton onClick={() => setRetry((n) => n + 1)}>
                Retry insights
              </ActionButton>
            </>
          ) : !value ? (
            <p role="status">Loading collected-game insights…</p>
          ) : (
            <>
              <h3>Collected games only</h3>
              <p className="muted">
                {value.gameCount} games · {value.eventCount}{" "}
                {value.eventCount === 1 ? "event" : "events"} ·{" "}
                {value.firstDate} to {value.lastDate}
              </p>
              <p className="muted">
                Full catalogue sample, not a career record or an estimate of
                playing strength. Date filters and saved packs do not change
                this summary.
              </p>
              {(["white", "black"] as const).map((side) => (
                <div key={side} className="master-profile-insights-side">
                  <h4>As {side === "white" ? "White" : "Black"}</h4>
                  <p>
                    {value.bySide[side].wins} wins · {value.bySide[side].draws}{" "}
                    draws · {value.bySide[side].losses} losses
                  </p>
                  {!!value.openings[side].length && (
                    <>
                      <small className="muted">Most recorded openings</small>
                      <ul>
                        {value.openings[side].map((o) => (
                          <li key={o.eco + o.name}>
                            {o.eco} · {o.name} · {o.games}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              ))}
              {!!value.unresolvedSide && (
                <p>{value.unresolvedSide} games have an unresolved side.</p>
              )}
              <p className="muted">
                Time control recorded for{" "}
                {value.gameCount - (value.timeControls.unknown ?? 0)} of{" "}
                {value.gameCount} games.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

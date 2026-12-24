import { useEffect, useMemo, useRef, useState } from "react";
import {
  downloadMasterPlayerPack,
  masterPlayerPackStatus,
  planMasterPlayerPack,
  removeMasterPlayerPack,
  type MasterRelease,
  type PlayerPackStatus,
} from "./masterPack";
import { ActionButton, ActionGroup } from "./uiPrimitives";
import { masterDateScopeLabel } from "./masterDateGroups";

export function MasterPlayerDownload({
  release,
  playerId,
  dateScope,
  onRemoved,
}: {
  release: MasterRelease;
  playerId: string;
  dateScope?: string;
  onRemoved: () => void;
}) {
  const plan = useMemo(
    () => planMasterPlayerPack(release, playerId, dateScope),
    [release, playerId, dateScope],
  );
  const [status, setStatus] = useState<PlayerPackStatus | "checking">(
    "checking",
  );
  const [busy, setBusy] = useState<"download" | "remove">();
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(false);
  const operation = useRef<AbortController | undefined>(undefined);

  function begin() {
    operation.current?.abort();
    const controller = new AbortController();
    operation.current = controller;
    return controller;
  }
  async function refresh(controller: AbortController) {
    try {
      const next = await masterPlayerPackStatus(
        release,
        playerId,
        controller.signal,
        dateScope,
      );
      if (operation.current === controller && !controller.signal.aborted)
        setStatus(next);
    } catch {
      if (operation.current === controller && !controller.signal.aborted)
        setStatus("unavailable");
    }
  }
  useEffect(() => {
    const controller = begin();
    setStatus("checking");
    setBusy(undefined);
    setMessage("");
    setRetry(false);
    void refresh(controller);
    return () => {
      operation.current?.abort();
      operation.current = undefined;
    };
  }, [release, playerId, dateScope]);

  async function download() {
    const controller = begin();
    setBusy("download");
    setProgress(0);
    setMessage("");
    setRetry(false);
    try {
      await downloadMasterPlayerPack(
        release,
        playerId,
        controller.signal,
        (done) => {
          if (operation.current === controller && !controller.signal.aborted)
            setProgress(done);
        },
        dateScope,
      );
    } catch {
      if (operation.current === controller) {
        setRetry(true);
        setMessage(
          controller.signal.aborted
            ? "Download cancelled. Verified files can be reused."
            : "Download incomplete. Check your connection and available storage, then retry.",
        );
      }
    } finally {
      if (operation.current === controller) {
        // A cancellation during the final atomic write may still have saved a
        // complete download. Always read the authoritative record afterward.
        const next = begin();
        await refresh(next);
        if (operation.current === next) setBusy(undefined);
      }
    }
  }
  async function remove() {
    const controller = begin();
    setBusy("remove");
    setMessage("");
    try {
      const result = await removeMasterPlayerPack(
        release,
        playerId,
        controller.signal,
        dateScope,
      );
      onRemoved();
      if (operation.current !== controller) return;
      setMessage(
        result.retained
          ? "Download removed. Other records need repair; score files retained."
          : "Download removed. Shared files kept.",
      );
    } catch {
      if (operation.current === controller && !controller.signal.aborted)
        setMessage("Could not remove the download. Try again.");
    } finally {
      if (operation.current === controller) {
        const next = begin();
        await refresh(next);
        if (operation.current === next) setBusy(undefined);
      }
    }
  }
  const size =
    plan.scoreBytes < 1024 * 1024
      ? Math.max(1, Math.ceil(plan.scoreBytes / 1024)) + " KiB"
      : (plan.scoreBytes / (1024 * 1024)).toFixed(1) + " MiB";
  return (
    <section
      className="master-player-download"
      aria-label="Player offline download"
    >
      <ActionGroup
        className="master-player-download-actions"
        aria-label="Download controls"
      >
        {busy === "download" ? (
          <ActionButton onClick={() => operation.current?.abort()}>
            Cancel download
          </ActionButton>
        ) : status === "ready" ? (
          <ActionButton disabled={!!busy} onClick={() => void remove()}>
            Remove download
          </ActionButton>
        ) : (
          <ActionButton
            disabled={
              !!busy || status === "checking" || status === "unavailable"
            }
            onClick={() => void download()}
          >
            {status === "incomplete" || retry
              ? "Retry download"
              : "Download for offline"}
          </ActionButton>
        )}
        {status === "incomplete" && !busy && (
          <ActionButton onClick={() => void remove()}>
            Remove download
          </ActionButton>
        )}
        <small className="muted">
          {masterDateScopeLabel(dateScope)} · {plan.gameCount} games · {size}
        </small>
      </ActionGroup>
      <small className="muted" role="status">
        {busy === "download"
          ? `Downloading ${progress}/${plan.shardIds.length} score files…`
          : busy === "remove"
            ? "Removing download…"
            : status === "ready"
              ? "Saved for offline"
              : status === "incomplete"
                ? "Download incomplete"
                : status === "unavailable"
                  ? "Offline downloads unavailable in this browser"
                  : status === "checking"
                    ? "Checking download…"
                    : ""}
        {message && <> {message}</>}
      </small>
    </section>
  );
}

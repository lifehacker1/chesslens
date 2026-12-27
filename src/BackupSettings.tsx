import {
  downloadDriveBackup,
  uploadDriveBackup,
  loadGoogleIdentity,
  signIn,
} from "./driveBackup";
import { useEffect, useState } from "react";
import {
  createBackup,
  parseBackup,
  restoreBackup,
  type Backup,
} from "./backup";
import { assertBackupBytes, backupBlob } from "./backupSize";
import { downloadFile } from "./archiveLibrary";
import type { ReviewSession } from "./reviewStorage";
export function BackupSettings({
  current,
  disabled,
  onBusy,
}: {
  current: ReviewSession;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const [preview, setPreview] = useState<Backup | null>(null),
    [preferences, setPreferences] = useState(false),
    [recovery, setRecovery] = useState(false),
    [done, setDone] = useState(false);
  const configuredId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
  const [clientId, setClientId] = useState<string>(() => {
    try {
      return (
        configuredId || localStorage.getItem("chesslens-google-client") || ""
      );
    } catch {
      return configuredId;
    }
  });
  const [driveOpen, setDriveOpen] = useState(false),
    [googleReady, setGoogleReady] = useState(false),
    [token, setToken] = useState("");
  const [expiry, setExpiry] = useState(0),
    [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    if (!driveOpen || !clientId.endsWith(".apps.googleusercontent.com")) return;
    let live = true;
    loadGoogleIdentity()
      .then(() => {
        if (live) setGoogleReady(true);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [driveOpen, clientId, loadAttempt]);
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(
      () => setToken(""),
      Math.max(0, expiry - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [token, expiry]);
  async function run(work: () => Promise<void>) {
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Backup operation failed.");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  async function exportRecovery() {
    setRecovery(false);
    setStatus("");
    await run(async () => {
      const backup = await createBackup(current);
      downloadFile(
        "chesslens-backup-" + new Date().toISOString().slice(0, 10) + ".json",
        backupBlob(JSON.stringify(backup)),
      );
      setRecovery(true);
      setStatus("Backup download prepared. Keep this file safe.");
    });
  }
  return (
    <section className="panel backup-settings" aria-label="Backup and restore">
      <h2>Backup and restore</h2>
      <p>
        Export played games (including in-progress sessions), saved games, saved
        analysis, your current review, practice history, downloads and app
        preferences. Engine binaries and fetched-game caches are excluded.
      </p>
      {disabled && (
        <p>
          Wait for the current game analysis to finish, or stop it before
          managing backups.
        </p>
      )}
      <fieldset disabled={busy || disabled}>
        <button onClick={() => void exportRecovery()}>
          Download full backup
        </button>
        <label>
          Choose backup JSON
          <input
            aria-label="Choose backup JSON"
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              setPreview(null);
              setRecovery(false);
              setDone(false);
              setError("");
              setStatus("");
              if (!file) return;
              await run(async () => {
                assertBackupBytes(file.size);
                setPreview(parseBackup(await file.text()));
              });
            }}
          />
        </label>
        <details onToggle={(e) => setDriveOpen(e.currentTarget.open)}>
          <summary>Google Drive backup</summary>
          {!configuredId && (
            <label>
              Google OAuth web client ID
              <input
                value={clientId}
                disabled={!!token}
                onChange={(e) => setClientId(e.target.value.trim())}
                placeholder="…apps.googleusercontent.com"
              />
            </label>
          )}
          {!token ? (
            <>
              <button
                disabled={
                  !googleReady ||
                  !clientId.endsWith(".apps.googleusercontent.com")
                }
                onClick={() =>
                  void run(async () => {
                    const auth = await signIn(clientId);
                    setToken(auth.access_token);
                    setExpiry(Date.now() + Number(auth.expires_in) * 1000);
                    try {
                      localStorage.setItem("chesslens-google-client", clientId);
                    } catch {}
                    setStatus("Connected to Google Drive.");
                  })
                }
              >
                Sign in with Google
              </button>
              {!googleReady && error && (
                <button onClick={() => setLoadAttempt((n) => n + 1)}>
                  Retry Google sign-in
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={() =>
                  void run(async () => {
                    await uploadDriveBackup(token, await createBackup(current));
                    setStatus("Backup saved to Google Drive.");
                  })
                }
              >
                Save backup to Google Drive
              </button>
              <button
                onClick={() =>
                  void run(async () => {
                    setPreview(null);
                    setDone(false);
                    setRecovery(false);
                    setPreview(await downloadDriveBackup(token));
                    setStatus("Google Drive backup ready to review.");
                  })
                }
              >
                Restore from Google Drive
              </button>
              <button
                onClick={() => {
                  setToken("");
                  setStatus("Disconnected from Google Drive.");
                }}
              >
                Disconnect
              </button>
            </>
          )}
        </details>
        {preview && !done && (
          <div aria-label="Restore preview">
            <h3>Restore preview</h3>
            <p>
              {preview.playSessions.length} played sessions,{" "}
              {preview.games.length} saved games, {preview.analyses.length}{" "}
              recent analysis records, {preview.learning.puzzles.length}{" "}
              practice positions, {preview.learning.completed.length} completed
              lessons, {preview.coordinates?.history.length ?? 0} coordinate
              rounds, {preview.collections.length} download collections and{" "}
              {Object.keys(preview.preferences).length} preferences.
            </p>
            <p>
              Played sessions with an existing ID keep the local copy. Other
              duplicates merge with existing games. Existing game names, engine
              choices and practice progress are kept. The backup's current
              review appears under Games → ChessLens.
            </p>
            <label>
              <input
                type="checkbox"
                checked={preferences}
                onChange={(e) => setPreferences(e.target.checked)}
              />{" "}
              Restore app preferences too (takes effect after reload)
            </label>
            <p>
              First download a recovery copy using Download full backup. Restore
              writes across browser stores; if storage fills up, some records
              may already be restored. You can retry the same file without
              duplicating games.
            </p>
            <button
              disabled={!recovery}
              onClick={() =>
                void run(async () => {
                  setStatus("Waiting for background jobs...");
                  try {
                    await restoreBackup(preview, preferences, setStatus);
                    setDone(true);
                  } catch (e) {
                    throw Error(
                      "Restore did not finish. Some records may have been restored; your recovery file is unchanged. " +
                        (e instanceof Error ? e.message : ""),
                    );
                  }
                })
              }
            >
              Merge backup into this device
            </button>
            <button
              onClick={() => {
                setPreview(null);
                setStatus("");
              }}
            >
              Cancel restore
            </button>
          </div>
        )}
      </fieldset>
      {busy && <p role="status">{status || "Preparing backup..."}</p>}
      {!busy && status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
      {done && <button onClick={() => location.reload()}>Reload app</button>}
    </section>
  );
}

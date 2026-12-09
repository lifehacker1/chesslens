import { BACKUP_LIMIT, parseBackup, type Backup } from "./backup";
const scope = "https://www.googleapis.com/auth/drive.appdata";
const filename = "chesslens-backup-v1.json";
const files = "https://www.googleapis.com/drive/v3/files";
type Token = { access_token: string; expires_in: number; error?: string };
type Identity = {
  initTokenClient: (opts: {
    client_id: string;
    scope: string;
    callback: (response: Token) => void;
    error_callback: () => void;
  }) => { requestAccessToken: () => void };
};
function identity() {
  return (window as Window & { google?: { accounts?: { oauth2?: Identity } } })
    .google?.accounts?.oauth2;
}
let loading: Promise<void> | undefined;
export function loadGoogleIdentity() {
  if (identity()) return Promise.resolve();
  if (!loading)
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        loading = undefined;
        reject(
          Error(
            "Google sign-in is unavailable. Check your connection or use a local backup.",
          ),
        );
      };
      document.head.appendChild(script);
    });
  return loading;
}
export function signIn(clientId: string): Promise<Token> {
  return new Promise((resolve, reject) => {
    const api = identity();
    if (!api) throw Error("Google sign-in is still loading.");
    api
      .initTokenClient({
        client_id: clientId.trim(),
        scope,
        callback: (r) =>
          r.error || !r.access_token
            ? reject(Error("Google did not grant backup access."))
            : resolve(r),
        error_callback: () =>
          reject(Error("Google sign-in was closed or blocked.")),
      })
      .requestAccessToken();
  });
}
async function drive(token: string, url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", "Bearer " + token);
  const r = await fetch(url, { ...init, headers, cache: "no-store" });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Google sign-in expired. Disconnect and sign in again."
        : "Google Drive request failed (" +
            r.status +
            "). Your local backup is available.",
    );
  return r;
}
async function newest(token: string) {
  const q = new URLSearchParams({
    spaces: "appDataFolder",
    q: `trashed = false and name = '${filename}'`,
    orderBy: "modifiedTime desc",
    fields: "files(id,size)",
    pageSize: "1",
  });
  const result = await (await drive(token, files + "?" + q)).json();
  return result.files?.[0] as { id: string; size?: string } | undefined;
}
export async function uploadDriveBackup(token: string, backup: Backup) {
  const body = new Blob([JSON.stringify(backup)], { type: "application/json" });
  if (body.size > BACKUP_LIMIT) throw Error("Backup exceeds the 50 MB limit.");
  const existing = await newest(token);
  const upload = "https://www.googleapis.com/upload/drive/v3/files";
  if (existing) {
    await drive(
      token,
      upload + "/" + encodeURIComponent(existing.id) + "?uploadType=media",
      { method: "PATCH", body },
    );
    return;
  }
  const boundary = crypto.randomUUID();
  const metadata = JSON.stringify({
    name: filename,
    parents: ["appDataFolder"],
    mimeType: "application/json",
  });
  const multipart = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n`,
      body,
      `\r\n--${boundary}--`,
    ],
    { type: "multipart/related; boundary=" + boundary },
  );
  await drive(token, upload + "?uploadType=multipart", {
    method: "POST",
    body: multipart,
  });
}
export async function downloadDriveBackup(token: string) {
  const file = await newest(token);
  if (!file)
    throw Error("No ChessLens backup was found in this Google account.");
  if (Number(file.size) > BACKUP_LIMIT)
    throw Error("Backup exceeds the 50 MB limit.");
  const body = await (
    await drive(token, files + "/" + encodeURIComponent(file.id) + "?alt=media")
  ).blob();
  if (body.size > BACKUP_LIMIT) throw Error("Backup exceeds the 50 MB limit.");
  const text = await body.text();
  const raw = JSON.parse(text);
  if (raw?.format !== "chesslens-backup" || raw.version !== 1)
    throw Error("Unsupported ChessLens Drive backup.");
  return parseBackup(text);
}

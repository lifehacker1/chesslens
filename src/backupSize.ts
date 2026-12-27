// Backup v1 limits file bytes, not UTF-16 code units. This module is shared
// by Settings, Drive and collection exports without importing restore code.
export const BACKUP_LIMIT = 50 * 1024 * 1024;
const sizeError = "Backup exceeds the 50 MB limit.";

// Match Blob/TextEncoder UTF-8 semantics without allocating an encoded copy.
// String length is a lower bound; valid surrogate pairs consume four bytes,
// and lone surrogates become three-byte replacement characters.
export function backupTextFits(text: string, limit = BACKUP_LIMIT) {
  let bytes = text.length;
  if (bytes > limit) return false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) continue;
    if (c < 0x800) bytes++;
    else if (
      c >= 0xd800 &&
      c <= 0xdbff &&
      text.charCodeAt(i + 1) >= 0xdc00 &&
      text.charCodeAt(i + 1) <= 0xdfff
    ) {
      bytes += 2;
      i++;
    } else bytes += 2;
    if (bytes > limit) return false;
  }
  return true;
}

export function assertBackupBytes(size: number, limit = BACKUP_LIMIT) {
  if (size > limit) throw Error(sizeError);
}

// Check the final representation, including normalized JSON or indentation,
// before a download/upload or any success/recovery flag is produced.
export function backupBlob(text: string, limit = BACKUP_LIMIT) {
  if (!backupTextFits(text, limit)) throw Error(sizeError);
  const body = new Blob([text], { type: "application/json" });
  assertBackupBytes(body.size, limit);
  return body;
}

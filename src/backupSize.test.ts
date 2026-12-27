import { expect, it } from "vitest";
import {
  assertBackupBytes,
  backupBlob,
  backupTextFits,
  BACKUP_LIMIT,
} from "./backupSize";

it("uses exact UTF-8 byte lengths without counting UTF-16 units as bytes", () => {
  expect(BACKUP_LIMIT).toBe(50 * 1024 * 1024);
  const samples = [
    "",
    "A",
    "é",
    "棋",
    "♞",
    "🧩",
    "\ud800",
    "\udc00",
    "A🧩棋é\ud800z",
    JSON.stringify({ name: "ఆనంద్ ♞" }),
  ];
  for (const text of samples) {
    const bytes = new TextEncoder().encode(text).length;
    expect(backupTextFits(text, bytes)).toBe(true);
    expect(backupTextFits(text, bytes + 1)).toBe(true);
    if (bytes) expect(backupTextFits(text, bytes - 1)).toBe(false);
  }
});

it("admits an exact final JSON byte limit and rejects a multibyte overrun before creating a file", async () => {
  const text = JSON.stringify({ name: "棋".repeat(20) });
  const bytes = new TextEncoder().encode(text).length;
  const body = backupBlob(text, bytes);
  expect(body.type).toBe("application/json");
  expect(body.size).toBe(bytes);
  expect(await body.text()).toBe(text);
  expect(text.length).toBeLessThan(bytes - 1);
  expect(() => backupBlob(text, bytes - 1)).toThrow("Backup exceeds");
  expect(() => assertBackupBytes(bytes, bytes - 1)).toThrow("Backup exceeds");
  expect(() => assertBackupBytes(bytes, bytes)).not.toThrow();
});

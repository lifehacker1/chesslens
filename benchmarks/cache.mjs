import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Include rule history. Equal boards can have different repetition claims.
export function positionKey(config, initialFen, moves) {
  return sha256(JSON.stringify([1, config, initialFen, moves]));
}

export async function cachedEvaluation(directory, key, compute) {
  const folder = path.join(directory, key.slice(0, 2));
  const file = path.join(folder, key + ".json");
  try {
    const record = JSON.parse(await readFile(file, "utf8"));
    if (record.key !== key || !Number.isFinite(record.evaluation?.cp) ||
        !Number.isInteger(record.evaluation?.depth)) {
      throw new Error("Invalid benchmark checkpoint " + file);
    }
    return { value: record.evaluation, reused: true };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const value = await compute();
  await mkdir(folder, { recursive: true });
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temporary, JSON.stringify({ key, evaluation: value }));
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
  return { value, reused: false };
}

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { StringDecoder } from "node:string_decoder";
import { createZstdDecompress, zstdDecompressSync } from "node:zlib";
import { pipeline } from "node:stream/promises";

export async function verifyInput(path, expected) {
  if (!/^[a-f0-9]{64}$/i.test(expected ?? ""))
    throw Error("Supply --sha256=<path>:<64 hex digits> for " + path);
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  const hash = digest.digest("hex");
  if (hash !== expected.toLowerCase())
    throw Error("SHA-256 mismatch for " + path);
  return hash;
}

// Lichess pzstd archives prefix each independent frame with a 12-byte
// skippable header. Feeding the whole file to Node can stop at frame one.
async function* chunks(path) {
  if (!path.endsWith(".zst")) {
    yield* createReadStream(path);
    return;
  }
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    async function read(offset, length) {
      const bytes = Buffer.alloc(length);
      let n = 0;
      while (n < length) {
        const { bytesRead } = await file.read(bytes, n, length - n, offset + n);
        if (!bytesRead) throw Error("Truncated broadcast frame");
        n += bytesRead;
      }
      return bytes;
    }
    let offset = 0;
    while (offset < size) {
      const head = await read(offset, 12);
      if (offset === 0 && head.readUInt32LE(0) === 0xfd2fb528) {
        const decoder = createZstdDecompress();
        const done = pipeline(createReadStream(path), decoder).catch(
          (error) => error,
        );
        yield* decoder;
        const failure = await done;
        if (failure) throw failure;
        if (decoder.bytesWritten !== size)
          throw Error(
            "Use a single Zstandard frame or a pzstd broadcast archive.",
          );
        return;
      }
      const length = head.readUInt32LE(8);
      if (
        head.readUInt32LE(0) !== 0x184d2a50 ||
        head.readUInt32LE(4) !== 4 ||
        !length ||
        length > 64 * 1024 * 1024 ||
        offset + 12 + length > size
      )
        throw Error("Invalid broadcast frame");
      yield zstdDecompressSync(await read(offset + 12, length), {
        maxOutputLength: 128 * 1024 * 1024,
      });
      offset += 12 + length;
    }
  } finally {
    await file.close();
  }
}

export async function* broadcastScores(path) {
  const decoder = new StringDecoder("utf8");
  let tail = "";
  for await (const bytes of chunks(path)) {
    const pieces = (tail + decoder.write(bytes)).split(/(?=^\[Event ")/m);
    tail = pieces.pop() ?? "";
    for (const score of pieces) if (score.trim()) yield score.trim();
    if (tail.length > 4 * 1024 * 1024)
      throw Error("Oversized or malformed PGN record");
  }
  tail += decoder.end();
  if (tail.trim()) yield tail.trim();
}

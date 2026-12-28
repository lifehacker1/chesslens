// PERF-29: isolated Saved-only persistent file staging, not production backup.
// OPFS survives a reload but is not a portable/off-device backup.
import {
  captureSavedParts,
  preflightSavedParts,
} from "./backupSavedPartsPrototype";
import {
  prototypeLimits,
  volumeName,
  type PrototypeCaps,
} from "./backupPartsPrototype";

type Options = { limits?: Partial<PrototypeCaps>; signal?: AbortSignal };

function check(condition: unknown, reason: string): asserts condition {
  if (!condition) throw Error("Saved backup files: " + reason);
}

export function savedManifestFileName(id: string) {
  volumeName(id, 1); // Strict UUID admission, not an arbitrary path.
  return `chesslens-${id}.clbmanifest`;
}

async function writeBlob(
  directory: FileSystemDirectoryHandle,
  name: string,
  blob: Blob,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const handle = await directory.getFileHandle(name, { create: true });
  const writer = await handle.createWritable({ keepExistingData: false });
  try {
    await writer.write(blob);
    signal?.throwIfAborted();
    await writer.close();
  } catch (error) {
    // A failed close may already have invalidated the writer. Preserve the
    // original exception. A zero-byte placeholder is not a valid manifest.
    try {
      await writer.abort();
    } catch {}
    throw error;
  }
  check((await handle.getFile()).size === blob.size, "written file size");
}

async function freshDirectory(root: FileSystemDirectoryHandle, id: string) {
  // Never overwrite or clear an existing backup directory, including an
  // abandoned attempt. Cooperating writers use the same exclusive lock.
  try {
    await root.getDirectoryHandle(id);
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError")
      return root.getDirectoryHandle(id, { create: true });
    throw error;
  }
  throw Error("Saved backup files: capture ID already exists");
}

/** The manifest is the last successful file write, only after capture's
 * final source revision/EOF check and every provisional volume close/size
 * check. An interrupted directory can retain provisional parts; it must
 * never be mistaken for a completed backup. Do not auto-delete anything
 * except our own failed manifest placeholder. */
export async function stageSavedFiles(
  db: IDBDatabase,
  root: FileSystemDirectoryHandle,
  id: string,
  options: Options = {},
) {
  const manifestName = savedManifestFileName(id);
  prototypeLimits(options.limits);
  options.signal?.throwIfAborted();
  check(navigator.locks, "exclusive capture lock unavailable");
  return navigator.locks.request(
    "chesslens-saved-files-prototype:" + id,
    { mode: "exclusive", signal: options.signal },
    async () => {
      options.signal?.throwIfAborted();
      const directory = await freshDirectory(root, id);
      const result = await captureSavedParts(
        db,
        id,
        async (part) =>
          writeBlob(directory, part.name, part.blob, options.signal),
        options,
      );
      // No manifest on failures or cancellation before the commit write.
      options.signal?.throwIfAborted();
      try {
        await writeBlob(directory, manifestName, result.blob, options.signal);
      } catch (error) {
        // This ID is exclusively owned by this invocation. If cleanup fails,
        // an incomplete placeholder still needs full preflight; never report
        // success. Storage crashes/hostile writers are not certified.
        try {
          await directory.removeEntry(manifestName);
        } catch {}
        throw error;
      }
      // Successful manifest close is the commit point. Cancellation after
      // that close cannot retroactively make a written file incomplete.
      return {
        id,
        manifestName,
        partNames: result.manifest.volumes.map((v) => v.name),
        records: result.manifest.counts.saved,
        totalBytes: result.manifest.totalBytes,
      };
    },
  );
}

/** Reopen all selected files by name, not selection order. File handles
 * are metadata; underlying frame reads stay bounded by preflightSavedParts.
 * Does not write to IndexedDB, localStorage, or any selected file. */
export async function preflightSavedFileSelection(
  files: readonly File[],
  options: Options = {},
) {
  const cap = prototypeLimits(options.limits);
  options.signal?.throwIfAborted();
  check(files.length <= cap.volumes + 1, "selection count");
  const manifests = files.filter((f) => f.name.endsWith(".clbmanifest"));
  check(manifests.length === 1, "select exactly one manifest");
  const manifest = manifests[0];
  const proof = await preflightSavedParts(
    manifest,
    files.filter((f) => f !== manifest).map((f) => ({ name: f.name, blob: f })),
    options,
  );
  check(
    manifest.name === savedManifestFileName(proof.manifest.id),
    "manifest filename",
  );
  return proof;
}

export async function reopenSavedFiles(
  root: FileSystemDirectoryHandle,
  id: string,
  options: Options = {},
) {
  const name = savedManifestFileName(id);
  const cap = prototypeLimits(options.limits);
  options.signal?.throwIfAborted();
  const directory = await root.getDirectoryHandle(id);
  // Require the completion marker before opening any provisional part.
  const manifest = await (await directory.getFileHandle(name)).getFile();
  check(
    manifest.size > 0 && manifest.size <= cap.manifest,
    "manifest byte limit",
  );
  const files = [manifest];
  const entries = directory as FileSystemDirectoryHandle & {
    values(): AsyncIterable<FileSystemHandle>;
  };
  for await (const entry of entries.values()) {
    options.signal?.throwIfAborted();
    if (entry.name === name) continue;
    check(entry.kind === "file", "unexpected directory");
    check(files.length < cap.volumes + 1, "selection count");
    files.push(await (entry as FileSystemFileHandle).getFile());
  }
  const proof = await preflightSavedFileSelection(files, options);
  check(proof.manifest.id === id, "capture identity");
  return proof;
}

import { expect, test } from "vitest";
import { createMasterMetadataCache } from "./masterMetadataCache";

const fresh = () => new AbortController().signal;
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

test("bounded weighted LRU retains deeply immutable values and evicts least recently used", async () => {
  const cache = createMasterMetadataCache(1400, 2);
  const calls = [];
  const get = (key, bytes = 100) =>
    cache.get(key, bytes, fresh(), async () => {
      calls.push(key);
      return [{ value: { key } }];
    });
  const a = await get("a");
  await get("b");
  expect(await get("a")).toBe(a);
  expect(Object.isFrozen(a[0].value)).toBe(true);
  expect(() => (a[0].value.key = "changed")).toThrow();
  await get("c");
  expect(cache.stats()).toMatchObject({
    entries: 2,
    estimatedBytes: 1312,
    hits: 1,
    evictions: 1,
    pending: 0,
  });
  await get("b");
  expect(calls).toEqual(["a", "b", "c", "b"]);
  await get("large", 400);
  await get("large", 400);
  expect(calls.slice(-2)).toEqual(["large", "large"]);
  expect(cache.stats().estimatedBytes).toBeLessThanOrEqual(1400);
});

test("one caller can abort without aborting another caller of a shared verified read", async () => {
  const cache = createMasterMetadataCache();
  const first = new AbortController(),
    second = new AbortController();
  const reading = deferred();
  let underlying,
    reads = 0;
  const load = (signal) => {
    reads++;
    underlying = signal;
    return reading.promise;
  };
  const a = cache.get("group", 100, first.signal, load);
  const b = cache.get("group", 100, second.signal, load);
  const rejected = expect(a).rejects.toThrow();
  await Promise.resolve();
  first.abort();
  await rejected;
  expect(underlying.aborted).toBe(false);
  reading.resolve([{ player: "1" }]);
  expect(await b).toEqual([{ player: "1" }]);
  expect(await cache.get("group", 100, fresh(), load)).toEqual([
    { player: "1" },
  ]);
  expect(reads).toBe(1);
  expect(cache.stats()).toMatchObject({
    entries: 1,
    pending: 0,
    hits: 1,
    shared: 1,
  });
});

test("all cancellations disown the pending result and a replacement can complete independently", async () => {
  const cache = createMasterMetadataCache();
  const first = new AbortController(),
    second = new AbortController();
  const reading = deferred();
  let underlying;
  const load = (signal) => {
    underlying = signal;
    return reading.promise;
  };
  const a = cache.get("group", 100, first.signal, load);
  const b = cache.get("group", 100, second.signal, load);
  const rejects = Promise.all([
    expect(a).rejects.toThrow(),
    expect(b).rejects.toThrow(),
  ]);
  await Promise.resolve();
  first.abort();
  second.abort();
  await rejects;
  expect(underlying.aborted).toBe(true);
  expect(cache.stats()).toMatchObject({ entries: 0, pending: 0 });
  const replacement = await cache.get("group", 100, fresh(), async () => [
    "new",
  ]);
  reading.resolve(["obsolete"]);
  await Promise.resolve();
  await Promise.resolve();
  expect(await cache.get("group", 100, fresh(), async () => ["wrong"])).toBe(
    replacement,
  );
  expect(cache.stats()).toMatchObject({ entries: 1, pending: 0 });
});

test("failed validation is never retained and aborted hits never return data", async () => {
  const cache = createMasterMetadataCache();
  await expect(
    cache.get("page", 100, fresh(), async () => {
      throw Error("invalid checksum");
    }),
  ).rejects.toThrow("checksum");
  expect(cache.stats()).toMatchObject({ entries: 0, pending: 0 });
  expect(
    await cache.get("page", 100, fresh(), async () => ["verified"]),
  ).toEqual(["verified"]);
  const controller = new AbortController();
  controller.abort();
  await expect(
    cache.get("page", 100, controller.signal, async () => ["wrong"]),
  ).rejects.toThrow();
  expect(cache.stats()).toMatchObject({ entries: 1, hits: 0, pending: 0 });
});

test("byte accounting independently evicts before the entry cap", async () => {
  const cache = createMasterMetadataCache(1000, 64);
  for (let i = 0; i < 20; i++) {
    await cache.get(String(i), 100, fresh(), async () => [i]);
    expect(cache.stats().estimatedBytes).toBeLessThanOrEqual(1000);
    expect(cache.stats().entries).toBe(1);
  }
  expect(cache.stats().evictions).toBe(19);
  const countBound = createMasterMetadataCache(8192, 2);
  for (let i = 0; i < 20; i++)
    await countBound.get(String(i), 1, fresh(), async () => [i]);
  expect(countBound.stats()).toMatchObject({ entries: 2, evictions: 18 });
});

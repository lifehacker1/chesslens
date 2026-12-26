import { expect, test } from "vitest";
import {
  changedKeys,
  nextRevision,
  revisionToken,
  JOURNAL_LIMIT,
  JOURNAL_BYTES,
} from "./libraryRevisionJournal";
const tok = (n: number) => n.toString(16).padStart(32, "0");
const initial = nextRevision(null, tok(0));
test("journal is bounded and deduplicates keys only after exact checkpoint", () => {
  let marker = initial;
  for (let i = 1; i <= JOURNAL_LIMIT + 1; i++)
    marker = nextRevision(marker, tok(i), "key" + (i % 3));
  expect(marker.changes).toHaveLength(JOURNAL_LIMIT);
  expect(changedKeys(tok(0), marker)).toBeNull();
  expect(changedKeys(tok(1), marker)).toEqual(["key2", "key0", "key1"]);
  expect(changedKeys(tok(JOURNAL_LIMIT + 1), marker)).toEqual([]);
});
test("byte cap, reset and token-only rollback cannot bridge a missing revision", () => {
  const a = nextRevision(initial, tok(1), "a".repeat(40000));
  const b = nextRevision(a, tok(2), "b".repeat(40000));
  expect(b.changes).toHaveLength(1);
  expect(changedKeys(tok(0), b)).toBeNull();
  expect(
    new TextEncoder().encode(JSON.stringify(b.changes)).length,
  ).toBeLessThanOrEqual(JOURNAL_BYTES);
  const c = nextRevision(b, tok(3), "好".repeat(30000));
  expect(c.changes).toBeUndefined();
  const d = nextRevision(c, tok(4), "after rollback");
  expect(changedKeys(tok(2), d)).toBeNull();
  expect(changedKeys(tok(3), d)).toEqual(["after rollback"]);
  expect(changedKeys(tok(4), nextRevision(d, tok(5)))).toBeNull();
});
test("malformed, cyclic or broken token chain never certifies freshness", () => {
  const a = nextRevision(initial, tok(1), "a");
  const b = nextRevision(a, tok(2), "b");
  expect(revisionToken(b)).toBe(tok(2));
  for (const changes of [
    [
      { from: tok(9), to: tok(1), key: "a" },
      { from: tok(0), to: tok(2), key: "b" },
    ],
    [
      { from: tok(0), to: tok(1), key: "a" },
      { from: tok(1), to: tok(0), key: "b" },
      { from: tok(0), to: tok(2), key: "c" },
    ],
    [{ from: tok(0), to: tok(1), key: "a" }],
    [{ from: tok(0), to: tok(2), key: 1 }],
    [null],
    new Array(2),
  ])
    expect(changedKeys(tok(0), { ...b, changes })).toBeNull();
  expect(changedKeys(tok(0), { ...b, token: "bad" })).toBeNull();
  const malformed = { ...b, changes: new Array(2) };
  expect(changedKeys(tok(0), nextRevision(malformed, tok(3), "c"))).toBeNull();
  expect(changedKeys(tok(2), nextRevision(malformed, tok(3), "c"))).toEqual([
    "c",
  ]);
});

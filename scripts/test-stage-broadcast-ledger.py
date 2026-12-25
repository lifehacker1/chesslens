"""Offline fixture checks for explicit staging, retention and resumption."""
import hashlib
import io
import json
from pathlib import Path
import runpy
import sys
import tempfile
from unittest.mock import patch
import urllib.error

repo = Path(sys.argv[1]).resolve()
script = Path(sys.argv[2]).resolve()
official = Path(sys.argv[3]).resolve()
month = "2024-11"
name = f"lichess_db_broadcast_{month}.pgn.zst"
payload = b"synthetic fixture, never a real source archive"
expected = hashlib.sha256(payload).hexdigest()

class Response(io.BytesIO):
    status = 200

def simulate(root, *, fetch=True, reply=None, check_exit=None):
    staging, ledger = root/"staged", root/"ledger.json"
    argv = [str(script), str(repo), str(staging), str(root/"fixture-checksums.txt"), str(ledger)]
    if fetch: argv += ["--fetch", month]
    # runpy in-process invokes atexit only at interpreter shutdown. Model
    # the normal subprocess exit by running the single registered cleanup.
    cleanups = []
    with patch("sys.argv", argv), patch("urllib.request.urlopen", side_effect=reply) as network, patch("atexit.register", side_effect=lambda fn: cleanups.append(fn)), patch("time.sleep"):
        try:
            runpy.run_path(str(script), run_name="__main__")
            assert check_exit is None
        except SystemExit as e:
            assert check_exit is not None and check_exit in str(e), str(e)
        finally:
            for fn in reversed(cleanups): fn()
        assert not ledger.with_suffix(".json.lock").exists()
        rows = json.loads(ledger.read_text())["sources"]
        return next(r for r in rows if r["month"] == month), network.call_count

def workspace():
    root=Path(tmp.name)
    for n in range(1,99):
        path=root/str(n)
        if not path.exists():
            path.mkdir()
            lines=official.read_text().splitlines()
            pins = [f"{expected}  {name}" if line.endswith(" "+name) else line for line in lines]
            assert any(line.startswith(expected) for line in pins)
            (path/"fixture-checksums.txt").write_text("\n".join(pins)+"\n")
            (path/"staged").mkdir()
            return path
    raise AssertionError("fixture root exhausted")

with tempfile.TemporaryDirectory(prefix="chesslens-ledger-fixture-") as temp:
    # Keep tests fully offline; replacement checksum is for synthetic data only.
    class T: pass
    tmp=T();tmp.name=temp
    r=workspace()
    row,calls=simulate(r, reply=[Response(payload)])
    assert row["status"]=="verified_local" and row["localSha256"]==expected and calls==1
    assert (r/"staged"/name).read_bytes()==payload
    retrieved=row["retrievedAt"]
    row,calls=simulate(r,reply=AssertionError("unexpected repeat fetch"))
    assert row["status"]=="verified_local" and row["retrievedAt"]==retrieved and calls==0
    # Existing byte mismatch is retained for quarantine, not overwritten.
    (r/"staged"/name).write_bytes(b"changed payload")
    row,calls=simulate(r,reply=AssertionError("unexpected changed-file fetch"))
    assert row["status"]=="changed_local_quarantine_required" and calls==0
    assert (r/"staged"/name).read_bytes()==b"changed payload"
    # Stale partial must survive under quarantine while exact candidate is promoted.
    r=workspace(); part=r/"staged"/(name+".part");part.write_bytes(b"partial")
    row,calls=simulate(r,reply=[Response(payload)])
    assert row["status"]=="verified_local" and calls==1
    assert [p.read_bytes() for p in (r/"staged").glob("*.interrupted-*")]==[b"partial"]
    # Complete hash mismatch must not retry or promote.
    r=workspace();row,calls=simulate(r,reply=[Response(b"incorrect")])
    assert row["status"]=="quarantine_or_retry_required" and calls==1
    assert not (r/"staged"/name).exists()
    assert [p.read_bytes() for p in (r/"staged").glob("*.quarantine-*")]==[b"incorrect"]
    # Source rate limits pause without additional network calls.
    r=workspace();row,calls=simulate(r, reply=[urllib.error.HTTPError("https://database.lichess.org/",429,"fixture",{},None)],check_exit="Rate limited")
    assert row["status"]=="rate_limited_pause" and calls==1
    # Bounded retries for transient server failures, with no final promotion.
    r=workspace();err=urllib.error.HTTPError("https://database.lichess.org/",503,"fixture",{},None)
    row,calls=simulate(r,reply=[err,err,err])
    assert row["status"]=="http_error" and calls==3 and not (r/"staged"/name).exists()
    print("7 offline fixture cases passed: first fetch, repeat, changed retained, interrupted, mismatch, rate limit and bounded retries")

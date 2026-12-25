"""Resumable official Lichess broadcast staging, never publishes or trains."""
import argparse, datetime, gzip, hashlib, json, os, re, time, urllib.error, urllib.request
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("repo",type=Path); p.add_argument("staging",type=Path)
p.add_argument("checksum_file",type=Path); p.add_argument("ledger",type=Path)
p.add_argument("--fetch",nargs="*",default=[],help="explicit YYYY-MM sources to fetch; no implicit all-history")
a=p.parse_args()
base="https://database.lichess.org/broadcast/"
pins={}
for line in a.checksum_file.read_text().splitlines():
 m=re.fullmatch(r"([a-f0-9]{64})\s+(lichess_db_broadcast_(\d{4}-\d{2})\.pgn\.zst)",line)
 if m:
  if m[3] in pins:raise ValueError("Duplicate checksum for "+m[3])
  pins[m[3]]=(m[2],m[1])
repo=a.repo/"data/masters-pilot"
archive0=b"".join((repo/f"august-november-2026.v3.json.gz.part-0{i}").read_bytes() for i in range(4))
archive1=(repo/"targeted-coverage-v4.json.gz").read_bytes()
assert hashlib.sha256(archive0).hexdigest()=="1c842f0973248a661533e3a5e55d75d8353d65080df9f80c4a14b1b5f5a7f775"
assert hashlib.sha256(archive1).hexdigest()=="96e6a58ca7634bf2fd6b10ef4d72244a3d4c025f94b49a92970ad15e32564230"
catalogue={}
for edition,raw in [("v3",archive0),("v4-supplement",archive1)]:
 files=json.loads(gzip.decompress(raw))["files"]
 for s in json.loads(files["index.json"])["sources"]:
  name=s["file"];month=re.search(r"\d{4}-\d{2}",name).group()
  if month in catalogue and catalogue[month]["sha256"]!=s["sha256"]:raise ValueError("Prior published input conflict")
  catalogue.setdefault(month,{"sha256":s["sha256"],"editions":[]})["editions"].append(edition)
queue=["2024-11","2024-12","2025-10","2025-11","2026-02","2026-03"]
assert all(m in pins for m in set(queue)|set(catalogue)), "Missing official known month"
if any(m not in queue and m not in catalogue for m in a.fetch):raise ValueError("Fetch only explicitly queued months")
a.staging.mkdir(parents=True,exist_ok=True);a.ledger.parent.mkdir(parents=True,exist_ok=True)
# Single writer per ledger. A stale lock after a hard stop is deliberately
# not automatically removed: inspect the owner and staged bytes before resume.
import atexit
lock=a.ledger.with_suffix(a.ledger.suffix+".lock")
with lock.open("x") as f:f.write(str(os.getpid())+"\n")
atexit.register(lambda:lock.unlink(missing_ok=True))
prior={}
if a.ledger.exists():
 old=json.loads(a.ledger.read_text())
 prior={r["month"]:r for r in old["sources"]}
now=lambda:datetime.datetime.now(datetime.timezone.utc).isoformat()
def digest(path):
 h=hashlib.sha256()
 with path.open("rb") as f:
  while b:=f.read(1024*1024):h.update(b)
 return h.hexdigest()
def save(rows):
 data={"schemaVersion":1,"catalogueEdition":"b300387590410d819e71419f523154ed22b5002c47f46da9174fdad7a17dba12","scope":"Public broadcast file staging metadata only; not game coverage, model training or publication",
  "checksumList":"https://database.lichess.org/broadcast/sha256sums.txt","checksumListSha256":hashlib.sha256(a.checksum_file.read_bytes()).hexdigest(),"checkedAt":now(),"sources":rows}
 temp=a.ledger.with_suffix(".tmp");temp.write_text(json.dumps(data,indent=2)+"\n");temp.replace(a.ledger)
rows=[]
discovered={m[1] for f in a.staging.glob("lichess_db_broadcast_*.pgn.zst") if (m:=re.fullmatch(r"lichess_db_broadcast_(\d{4}-\d{2})\.pgn\.zst",f.name)) and m[1] in pins}
for month in sorted(set(catalogue)|set(queue)|discovered):
 name,sha=pins[month];file=a.staging/name;approved=catalogue.get(month,{}).get("sha256")
 row={"month":month,"file":name,"url":base+name,"officialSha256":sha,"previousPublishedInputSha256":approved,
  "previousInputEditions":catalogue.get(month,{}).get("editions",[]),"license":"CC BY-SA 4.0","licenseSource":"https://database.lichess.org/#broadcasts",
  "attribution":"Lichess broadcast exports; retain game-level source URL and license notice",
  "use":"Factual normalized scores under the source license. Separate model-use/output obligations review; no model trained by staging.",
  "status":"queued" if not approved else "previously_pinned","bytes":None,"verifiedAt":None,"retrievedAt":prior.get(month,{}).get("retrievedAt")}
 if approved and approved!=sha:row["status"]="changed_current_pin_review_required"
 if file.exists():
  row["bytes"]=file.stat().st_size;row["localSha256"]=digest(file)
  if row["localSha256"]==sha and (not approved or approved==sha):
   row["status"]="verified_local";row["verifiedAt"]=now()
   if not row["retrievedAt"]:
    row["stagingFileDateIST"]=datetime.datetime.fromtimestamp(file.stat().st_mtime,datetime.timezone(datetime.timedelta(hours=5,minutes=30))).date().isoformat()
    row["retrievalDateEvidence"]="existing staging file date, not independently recorded network retrieval time"
  else:row["status"]="changed_local_quarantine_required"
 rows.append(row)
save(rows)
for month in a.fetch:
 row=next(r for r in rows if r["month"]==month);name=row["file"];file=a.staging/name
 if row["status"]=="verified_local":print(month,"already verified; skip");continue
 if file.exists() or "review_required" in row["status"] or "quarantine" in row["status"]:
  print(month,"blocked; retain previous input and quarantine candidate");continue
 part=file.with_suffix(file.suffix+".part")
 if part.exists():
  quarantine=part.with_name(part.name+".interrupted-"+str(time.time_ns()));part.rename(quarantine)
 for attempt in range(3):
  try:
   with urllib.request.urlopen(row["url"],timeout=45) as r:
    if r.status!=200:raise ValueError("Expected exact 200")
    h=hashlib.sha256();n=0
    with part.open("xb") as out:
     while chunk:=r.read(1024*1024):
      n+=len(chunk)
      if n>100*1024*1024:raise ValueError("100 MiB source staging cap exceeded")
      h.update(chunk);out.write(chunk)
    if h.hexdigest()!=row["officialSha256"]:raise ValueError("Official hash mismatch")
   if file.exists():raise FileExistsError("Concurrent source appeared")
   # Publish locally without overwriting even if another process races.
   os.link(part,file);part.unlink();row.update(status="verified_local",bytes=n,localSha256=h.hexdigest(),retrievedAt=now(),verifiedAt=now());save(rows);print(month,n,"verified");break
  except urllib.error.HTTPError as e:
   row.update(status="rate_limited_pause" if e.code==429 else "http_error",error=str(e.code));save(rows)
   if e.code==429:raise SystemExit("Rate limited; pause rather than retry")
   if e.code<500 or attempt==2:break
  except (OSError,ValueError) as e:
   row.update(status="quarantine_or_retry_required",error=str(e));save(rows)
   # A complete hash mismatch or invalid bounded file must not be retried automatically.
   if isinstance(e,ValueError):break
   if attempt==2:break
  finally:
   if part.exists():part.rename(part.with_name(part.name+".quarantine-"+str(time.time_ns())))
  time.sleep(2**attempt)
save(rows)

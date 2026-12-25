import json,chess,hashlib,statistics,math,sys
from pathlib import Path
from collections import Counter
p=Path(sys.argv[1]); source=Path(sys.argv[2])
assert hashlib.sha256(source.read_bytes()).hexdigest()=="03b5ed7a52ee56e4a6034f9f53881d255fca9b578b3eee533ea917ecdfa41f07"
holdout=[r for r in json.loads(source.read_text())['rows'] if r['split']=='holdout']
raw=(p/'holdout-results.jsonl').read_bytes()
rows=[json.loads(l) for l in raw.splitlines() if l.strip()]
records=[r for r in rows if 'results' in r]
assert len(holdout)==len(records)==96 and rows[0]['candidate'].startswith('frozen beginner-probe-v2')
ids=['casual','club','master','max','beginner','human']
for r,q in zip(records,holdout):
 assert all(r[k]==q[k] for k in ('sourceMonth','sourceOrdinal','phase','ply','band','rating','opponentRating'))
 assert r['turn']==q['side']
 assert [v['id'] for v in r['results']]==ids
 b=chess.Board(q['fen'])
 assert len(set(v['referenceBest'] for v in r['results']))==1
 for v in r['results']:
  assert chess.Move.from_uci(v['selected']) in b.legal_moves
  if v['referenceBest']:assert chess.Move.from_uci(v['referenceBest']) in b.legal_moves
  if v['id']=='human':assert v['selected']==q['played']
  if v['engineBest']:assert chess.Move.from_uci(v['engineBest']) in b.legal_moves
  if v['regret'] is not None:assert v['regret']==(1 if q['side']=='w' else -1)*(v['referenceCp']-v['selectedCp'])
def stats(sub,id):
 vals=[next(v for v in r['results'] if v['id']==id) for r in sub]
 cp=[max(0,v['regret']) for v in vals if v['regret'] is not None]
 latency=[v['ms'] for v in vals if v['ms'] is not None]
 p90=lambda x: sorted(x)[math.ceil(.90*len(x))-1] if x else None
 sign=lambda r:1 if r['turn']=='w' else -1
 mates=[(v,r) for v,r in zip(vals,sub) if v['referenceMate'] is not None and sign(r)*v['referenceMate']>0]
 return dict(total=len(vals),finite=len(cp),medianCP=statistics.median(cp) if cp else None,p90CP=p90(cp),largeCP=sum(x>=200 for x in cp),
  negativeRaw=sum(v['regret'] is not None and v['regret']<0 for v in vals),
  missingReference=sum(v['referenceBest'] is None for v in vals),
  missingSelected=sum(v['selectedCp'] is None and v['selectedMate'] is None for v in vals),
  positiveMate=len(mates),mateMaintained=sum(v['selectedMate'] is not None and sign(r)*v['selectedMate']>0 for v,r in mates),
  latencyMedian=statistics.median(latency) if latency else None,
  latencyP95=sorted(latency)[math.ceil(.95*len(latency))-1] if latency else None)
unstable=[r for r in records if any(v['regret'] is not None and v['regret']<-100 for v in r['results'])]
stable=[r for r in records if r not in unstable]
summary={'sample':rows[0]['sample'],'rows':96,'legalChoices':576,'unstableWholeRows':len(unstable),'overall':{k:stats(records,k) for k in ids},'stableSensitivity':{k:stats(stable,k) for k in ids},'bands':{band:{k:stats([r for r in records if r['band']==band],k) for k in ids} for band in sorted({r['band'] for r in records})}}
(p/'holdout-summary.json').write_text(json.dumps(summary,indent=2)+'\n')
# Selection uses the original five baseline outcomes, not the candidate.
starts=[]; cells={}
for phase in ('opening','middlegame','endgame'):
 for side in ('w','b'):
  cand=[]
  for q,r in zip(holdout,records):
   if q['phase']!=phase or q['side']!=side:continue
   a=r['results'];ref=a[0]['referenceCp']
   if ref is not None and a[0]['referenceMate'] is None and abs(ref)<=100 and not any(v['regret'] is not None and v['regret'] < -100 for v in a if v['id']!='beginner'):
    cand.append(dict(sourceMonth=q['sourceMonth'],sourceOrdinal=q['sourceOrdinal'],ply=q['ply'],phase=phase,turn=side,fen=q['fen'],referenceCp=ref))
  cand.sort(key=lambda q:(abs(q['referenceCp']),q['sourceOrdinal'],q['ply']))
  cells[phase+':'+side]=len(cand)
  if len(cand)>=2:starts.extend(cand[:2])
print('96 rows, 576 legal choices independently replayed; SHA',hashlib.sha256(raw).hexdigest())
print('overall',json.dumps(summary['overall']))
print('eligible cells',cells)
if len(starts)==12:
 assert len({r['fen'] for r in starts})==12
 (p/'holdout-starts.json').write_text(json.dumps(dict(sampleSha=rows[0]['sample'],holdoutResultsSha=hashlib.sha256(raw).hexdigest(),starts=starts),indent=2)+'\n')
 print('Holdout starts frozen',hashlib.sha256((p/'holdout-starts.json').read_bytes()).hexdigest())
else:
 print('Preregistered full-game gate inconclusive (insufficient balanced cells); do not change filters.')

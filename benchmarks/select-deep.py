from pathlib import Path
import json,hashlib,chess,sys
p=Path(sys.argv[1]); sample=json.loads((p/'screen-positions.json').read_text())
raw=(p/'screen-results.jsonl').read_bytes(); rows=[json.loads(l) for l in raw.splitlines()]
assert len(rows)==len(sample)==87
legal=0
for r,q in zip(rows,sample):
 assert all(r[k]==q[k] for k in ['id','ply','fen','uci','playedSan','phase','legalCount'])
 b=chess.Board(r['fen'])
 assert b.san(chess.Move.from_uci(r['uci']))==r['playedSan']
 for name in ('best','recorded'):
  ev=r[name];b=chess.Board(r['fen'])
  assert chess.Move.from_uci(ev['best']) in b.legal_moves
  if name=='recorded':assert ev['best']==r['uci']
  if ev['kind']!='missing':assert ev['pv'][0]==ev['best']
  for u in ev['pv']:m=chess.Move.from_uci(u);assert m in b.legal_moves;b.push(m);legal+=1
known={'zLHj5psC':31,'X48w7T7e':42}
ids=list(dict.fromkeys(r['id'] for r in rows))
selected=[]
def finite(r):return r['best']['kind']==r['recorded']['kind']=='cp'
def regret(r):return r['best']['score']-r['recorded']['score']
for id in ids:
 rs=[r for r in rows if r['id']==id]
 if id in known:
  one=next(r for r in rs if r['ply']==known[id]);reason='existing coaching checkpoint'
 else:
  pool=[r for r in rs if finite(r) and regret(r)<=60 and abs(r['best']['score'])<=300 and r['legalCount']>=4]
  if pool:one=sorted(pool,key=lambda r:(-r['recorded']['score'],r['ply']))[0];reason='recorded choice candidate'
  else:
   pool=[r for r in rs if finite(r) and regret(r)>=0]
   if pool:one=sorted(pool,key=lambda r:(regret(r),r['ply']))[0];reason='fallback minimum finite nonnegative regret'
   else:print(id,'no qualifying candidate');continue
 selected.append({**next(q for q in sample if q['id']==id and q['ply']==one['ply']),'selectionReason':reason})
 pool=[r for r in rs if r['ply']!=one['ply'] and finite(r)]
 if pool:
  two=sorted(pool,key=lambda r:(-regret(r),r['ply']))[0]
  selected.append({**next(q for q in sample if q['id']==id and q['ply']==two['ply']),'selectionReason':'recorded error candidate'})
 print(id,one['ply'],reason,'regret',regret(one) if finite(one) else 'nonfinite', 'error',two['ply'] if pool else 'not available')
print('independently replayed',len(rows),'positions',legal,'PV plies', 'missing',sum(ev['kind']=='missing' for r in rows for ev in (r['best'],r['recorded'])))
print('screen results SHA',hashlib.sha256(raw).hexdigest())
(p/'deep-positions.json').write_text(json.dumps(selected,indent=2)+'\n')
print('deep positions',len(selected),hashlib.sha256((p/'deep-positions.json').read_bytes()).hexdigest())

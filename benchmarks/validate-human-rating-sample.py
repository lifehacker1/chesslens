import sys,json,hashlib,io,pathlib,re,collections
import chess,chess.pgn
if len(sys.argv)!=3: raise SystemExit('Usage: python benchmarks/validate-human-rating-sample.py <temporary-prefix-dir> <sample.json>')
root=pathlib.Path(sys.argv[1]);sample=json.loads(pathlib.Path(sys.argv[2]).read_text())
seen=set();names=set();buckets=collections.Counter()
for source in sample['sources']:
 month=source['month']; prefix=(root/(month+'.zst')).read_bytes();assert hashlib.sha256(prefix).hexdigest()==source['sha256']
 records=re.split(r'\n(?=\[Event ")',(root/(month+'.pgn')).read_text());assert len(records)==source['completeRecords']
 for r in (x for x in sample['rows'] if x['sourceMonth']==month):
  g=chess.pgn.read_game(io.StringIO(records[r['sourceOrdinal']]));assert g and not g.errors
  h=g.headers;assert h['Event']=='Rated Rapid game' and h['TimeControl']=='600+0' and h['Termination']=='Normal' and all(h.get(n)!='BOT' for n in ('WhiteTitle','BlackTitle'))
  for n in ('White','Black'):
   name=h[n].lower();assert name not in names;names.add(name)
  b=g.board();moves=list(g.mainline_moves())
  for move in moves[:r['ply']]:assert move in b.legal_moves;b.push(move)
  assert b.fen()==r['fen'],(b.fen(),r['fen'])
  assert moves[r['ply']].uci()==r['played'] and moves[r['ply']] in b.legal_moves
  assert b.legal_moves.count()>=4 and not b.is_check()
  assert b.turn==(r['side']=='w')
  key=' '.join(b.fen().split()[:4]);assert key not in seen;seen.add(key)
  a,z=(int(h['WhiteElo']),int(h['BlackElo'])) if b.turn else (int(h['BlackElo']),int(h['WhiteElo']))
  lo,hi=map(int,r['band'].split('-'));assert (a,z)==(r['rating'],r['opponentRating']) and lo<=a<=hi and lo<=z<=hi and abs(a-z)<=200
  nonp=sum(p.piece_type not in (chess.KING,chess.PAWN) for p in b.piece_map().values());n=len(b.piece_map());ply=r['ply']
  assert (r['phase']=='opening' and 8<=ply<=18 and nonp>=10) or (r['phase']=='middlegame' and ply>=20 and nonp>=8) or (r['phase']=='endgame' and ply>=36 and nonp<=4 and n>=5)
  buckets[(r['split'],r['band'],r['phase'],r['side'])]+=1
assert len(seen)==192 and len(names)==384 and len(buckets)==48 and set(buckets.values())=={4}
print('Independent python-chess replay:',len(seen),'distinct positions',len(names),'distinct players (identities not exported)',len(buckets),'balanced cells × 4. No holdout engine analysis.')

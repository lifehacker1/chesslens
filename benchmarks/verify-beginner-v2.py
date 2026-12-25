import chess,json,hashlib,math,statistics,sys
from pathlib import Path
from collections import Counter
p=Path(sys.argv[1]); frozen=json.loads((p/'starts.json').read_text())
rows=[json.loads(l) for l in (p/'results.jsonl').read_text().splitlines()]
assert rows[0]['starts']==frozen['starts']; assert rows[0]['sample']==hashlib.sha256((p/'starts.json').read_bytes()).hexdigest()
assert rows[0]['plyLimit']==140
matches=rows[2:]; assert len(matches)==24
expected={(i,c) for i in range(12) for c in ('w','b')}
seen=set(); outcome=Counter(); term=Counter(); phases={ph:Counter() for ph in ('opening','middlegame','endgame')}
latency={'beginner':[],'casual':[]}
for r in matches:
 key=(r['index'],r['casualColor']);assert key in expected and key not in seen;seen.add(key)
 q=frozen['starts'][r['index']];b=chess.Board(q['fen'])
 assert r['phase']==q['phase'] and r['startId']==q['sourceMonth']+':'+str(q['sourceOrdinal'])+':'+str(q['ply'])
 for m in r['moves']:
  move=chess.Move.from_uci(m['move']);assert move in b.legal_moves
  assert chess.Move.from_uci(m['engineBest']) in b.legal_moves
  side='w' if b.turn else 'b'
  assert side==m['turn'] and m['policy']==('beginner' if side==r['casualColor'] else 'casual')
  assert m['ms']>=0;latency[m['policy']].append(m['ms']);b.push(move)
 assert b.fen(en_passant='fen')==r['finalFen'] or b.fen()==r['finalFen'],(r['finalFen'],b.fen())
 t=r['termination'];term[t]+=1
 winner=r['winner']
 if t=='checkmate':
  assert b.is_checkmate() and winner==('b' if b.turn else 'w')
 elif t=='stalemate':assert b.is_stalemate() and winner is None
 elif t=='repetition':assert b.is_repetition(3) and winner is None
 elif t=='insufficient':assert b.is_insufficient_material() and winner is None
 elif t=='draw':assert b.is_fifty_moves() and winner is None
 elif t=='ply_cap':assert len(r['moves'])==140 and winner is None and not b.is_game_over(claim_draw=True)
 elif t=='flag':assert winner in ('w','b') and r['clocks']['b' if winner=='w' else 'w']<=0
 else:raise ValueError(t)
 actual=None if winner is None else 'beginner' if winner==r['casualColor'] else 'casual'
 assert actual==r['policyWinner']
 label=actual if actual else 'unresolved' if t=='ply_cap' else 'draw'
 outcome[label]+=1;phases[q['phase']][label]+=1
print('24 paired games exact legal moves and terminal FENs; plies',sum(map(len,latency.values())))
print('outcomes',dict(outcome),'terminations',dict(term),'per phase',{k:dict(v) for k,v in phases.items()})
percentile=lambda xs,p:sorted(xs)[math.ceil(p*len(xs))-1]
summary={k:{'count':len(v),'medianMs':statistics.median(v),'p95Ms':percentile(v,.95),'maxMs':max(v)} for k,v in latency.items()}
flag=sum(1 for r in matches if r['termination']=='flag' and r['policyWinner']=='casual')
passed=outcome['casual']>=14 and (outcome['beginner']+outcome['draw'])>=1 and outcome['unresolved']<=6 and flag==0 and summary['beginner']['p95Ms']<=150
print('latency',summary,'gate',passed,'candidate flags',flag)
print('results SHA',hashlib.sha256((p/'results.jsonl').read_bytes()).hexdigest())
(p/'summary.json').write_text(json.dumps(dict(outcomes=outcome,terminations=term,phaseOutcomes=phases,latency=summary,legalPlies=sum(map(len,latency.values())),candidateFlags=flag,passed=passed),indent=2)+'\n')

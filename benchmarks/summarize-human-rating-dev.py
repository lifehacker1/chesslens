import pathlib,json,statistics,math,collections,sys
if len(sys.argv)!=2: raise SystemExit("Usage: python benchmarks/summarize-human-rating-dev.py <directory-containing-human-rating-dev-results.jsonl>")
root=pathlib.Path(sys.argv[1])
data=[json.loads(l) for l in (root/'human-rating-dev-results.jsonl').read_text().splitlines()]
records=[r for r in data if 'results' in r]
if len(records)!=96:raise SystemExit(f'Incomplete development: {len(records)}/96 (do not use provisional results as conclusion)')
bands=sorted({r['band'] for r in records})
def summarize(rows,policy):
    vals=[];neg=0;unstable=0;missing=0;mate=0;opps=0;preserved=0;forced_loss=0;mismatch=0;lat=[]
    for r in rows:
        v=next(x for x in r['results'] if x['id']==policy);s=1 if r['turn']=='w' else -1
        if v['ms'] is not None:lat.append(v['ms'])
        if v['regret'] is not None:
            neg+=v['regret']<0;unstable+=v['regret']<-100;vals.append(max(0,v['regret']))
        elif v['referenceMate'] is not None or v['selectedMate'] is not None:
            mate+=1
        else:missing+=1
        if v['referenceMate'] is not None and s*v['referenceMate']>0:
            opps+=1;preserved+=v['selectedMate'] is not None and s*v['selectedMate']>0
        if v['selectedMate'] is not None and s*v['selectedMate']<0 and (v['referenceMate'] is None or s*v['referenceMate']>0):forced_loss+=1
        mismatch+=v['selected'] != v['referenceBest']
    vals.sort()
    return {'n':len(rows),'finiteCp':len(vals),'negativeRawRegret':neg,'negativeOver100Cp':unstable,'mateCases':mate,'missingScore':missing,'medianCp':statistics.median(vals) if vals else None,'p90Cp':vals[math.ceil(.9*len(vals))-1] if vals else None,'cpGe100':sum(v>=100 for v in vals),'cpGe200':sum(v>=200 for v in vals),'cpGe400':sum(v>=400 for v in vals),'positiveMateOpportunities':opps,'positiveMatePreserved':preserved,'newLosingMateEstimates':forced_loss,'differentFromReferenceTop':mismatch,'latencyP50ms':round(statistics.median(lat),1) if lat else None,'latencyP95ms':round(sorted(lat)[math.ceil(.95*len(lat))-1],1) if lat else None}
policies=['human','casual','club','master','max']
assert len({(r['sourceMonth'],r['sourceOrdinal']) for r in records})==96
assert collections.Counter((r['band'],r['phase'],r['turn']) for r in records)=={(b,p,c):4 for b in bands for p in ('opening','middlegame','endgame') for c in ('w','b')}
stable=[r for r in records if not any(v['regret'] is not None and v['regret']<-100 for v in r['results'])]
r={'schemaVersion':1,'sample':data[0]['sample'],'engine':data[0]['stockfish'],'developmentOnly':True,'measurement':'Same positions for human and engine within each rating band, fixed 10+0; cp regret negative estimates clipped at zero only in summary; raw retained. Separately report mate and missing scores. These samples are not rating measurements.','byBand':{b:{p:summarize([r for r in records if r['band']==b],p) for p in policies} for b in bands},'byPhase':{phase:{p:summarize([r for r in records if r['phase']==phase],p) for p in policies} for phase in ('opening','middlegame','endgame')},'global':{p:summarize(records,p) for p in policies},'sensitivity':{'definition':'exclude whole rows where any restricted query exceeds unrestricted reference by >100cp, not selected policy only; full results retained','unstableRows':len(records)-len(stable),'byBand':{b:{p:summarize([r for r in stable if r['band']==b],p) for p in policies} for b in bands}}}
(root/'human-rating-dev-summary.json').write_text(json.dumps(r,indent=2)+'\n')
for b,rr in r['byBand'].items():
 print(b,[(p,v['medianCp'],v['p90Cp'],v['cpGe200'],v['finiteCp'],v['mateCases'],v['missingScore']) for p,v in rr.items()])
print('All',[(p,v['medianCp'],v['p90Cp'],v['cpGe200'],v['positiveMatePreserved'],v['positiveMateOpportunities']) for p,v in r['global'].items()])

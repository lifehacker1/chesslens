import urllib.request,hashlib,pathlib,zstandard,io,json,sys
if len(sys.argv)!=3:
 raise SystemExit("Usage: python benchmarks/download-human-rating-prefixes.py <temporary-output-dir> <source-report.json>")
root=pathlib.Path(sys.argv[1]);root.mkdir(parents=True,exist_ok=True)
report=[]
for month in ['2026-08','2026-11']:
 url=f'https://database.lichess.org/standard/lichess_db_standard_rated_{month}.pgn.zst'
 cap=8*1024*1024
 req=urllib.request.Request(url,headers={'Range':f'bytes=0-{cap-1}','User-Agent':'ChessLens calibration research; bounded public CC0 archive sample'})
 with urllib.request.urlopen(req,timeout=60) as r:
  status=r.status; content_range=r.headers.get('Content-Range'); raw=r.read(cap)
  print(month,status,content_range,len(raw),flush=True)
  if status==206: assert content_range.startswith('bytes 0-'),content_range
 assert len(raw)==cap,(month,len(raw))
 p=root/f'{month}.zst'; p.write_bytes(raw)
 out=io.BytesIO(); reader=zstandard.ZstdDecompressor().stream_reader(io.BytesIO(raw))
 try:
  while chunk:=reader.read(1024*1024):out.write(chunk)
 except zstandard.ZstdError as e: print('partial stream stopped:', e,flush=True)
 text=out.getvalue().decode('utf8',errors='ignore')
 # Exclude final potentially incomplete game. Only complete records preceding another Event tag.
 cut=text.rfind('[Event "'); assert cut>0; text=text[:cut]
 (root/f'{month}.pgn').write_text(text)
 m={'month':month,'url':url,'license':'CC0','bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'httpStatus':status,'contentRange':content_range,'completeRecords':text.count('[Event "'),'decodedBytes':len(text.encode())}
 report.append(m);print({k:v for k,v in m.items() if k!='url'},flush=True)
p=pathlib.Path(sys.argv[2]);p.write_text(json.dumps(report,indent=2)+'\n')

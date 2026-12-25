import { Worker } from 'node:worker_threads';
import { resolve } from 'node:path';
import { readFileSync, appendFileSync, writeFileSync, existsSync } from 'node:fs';
import { Chess } from 'chess.js';
import { createHash } from 'node:crypto';
const pin=JSON.parse(readFileSync('benchmarks/data/human-rating-v1/engine-source-pin.json','utf8')); for(const [file,sha] of Object.entries(pin.files))if(createHash('sha256').update(readFileSync(file)).digest('hex')!==sha)throw Error('Pinned engine/source changed: '+file);
const p=process.argv[2]+'/';
const rows=JSON.parse(readFileSync(p+'screen-positions.json'));
const result=p+'screen-results.jsonl';
const worker=new Worker(resolve('benchmarks/engine-worker.mjs'),{workerData:{build:'single'},execArgv:[]});
let pending;worker.on('message',line=>pending?.(line));
function cmd(line){worker.postMessage(line)}
async function wait(command, handler){let timer;return new Promise((res,rej)=>{timer=setTimeout(()=>{pending=null;rej(Error('timeout '+command))},60000);pending=line=>{try{const r=handler(line);if(r!==undefined){clearTimeout(timer);pending=null;res(r)}}catch(e){clearTimeout(timer);pending=null;rej(e)}};cmd(command)})}
const ready=()=>wait('isready',line=>line==='readyok'?true:undefined);
async function search(row, nodes, restriction){
 cmd('ucinewgame');await ready();cmd('position fen '+row.fen);
 let last;const exact=new Map();
 const best=await wait('go nodes '+nodes+(restriction?' searchmoves '+restriction:''),line=>{
  if(line.startsWith('info ') && line.includes(' pv ')&&!/\b(?:lowerbound|upperbound)\b/.test(line)){
   const score=line.match(/\bscore (cp|mate) (-?\d+)/), pv=line.match(/\bpv (.+)$/),depth=line.match(/\bdepth (\d+)/);
   if(score&&pv&&depth){last={kind:score[1],score:Number(score[2]),depth:Number(depth[1]),pv:pv[1].trim().split(/\s+/)};exact.set(last.pv[0],last);}
  }
  if(line.startsWith('bestmove '))return line.split(/\s+/)[1]
 });
 if(restriction&&best!==restriction)throw Error('Restricted best differs '+JSON.stringify({last,best,restriction}));
 const chess=new Chess(row.fen);if(!chess.moves({verbose:true}).some(m=>m.lan===best))throw Error('Illegal best');
 const match=exact.get(best);if(!match)return {kind:'missing',score:null,depth:null,pv:[],best};
 for(const m of match.pv)chess.move(m);return {...match,best};
}
try{
 await wait('uci',l=>l==='uciok'?true:undefined);cmd('setoption name Hash value 16');cmd('setoption name Threads value 1');cmd('setoption name MultiPV value 1');await ready();
 let done=0;
 if(existsSync(result)){const prior=readFileSync(result,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse); for(const [i,r] of prior.entries()){if(r.id!==rows[i]?.id||r.ply!==rows[i]?.ply||r.fen!==rows[i]?.fen||r.uci!==rows[i]?.uci)throw Error('Resume mismatch'); for(const ev of [r.best,r.recorded]){const b=new Chess(r.fen);for(const m of ev.pv)b.move(m);}}done=prior.length;}else writeFileSync(result,'',{flag:'wx'});
 for(const row of rows.slice(done)){
  const best = await search(row,100000);
  const recorded = await search(row,100000,row.uci);
  console.log(row.id,row.ply,row.playedSan,best.kind,best.score,best.best,recorded.kind,recorded.score);
  appendFileSync(result,JSON.stringify({...row,best,recorded})+'\n');
 }
}finally{await worker.terminate()}

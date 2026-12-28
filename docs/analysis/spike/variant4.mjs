// The four combinations of the two changes of patch.mjs: ?queue=0|1 and ?early=0|1
import { readFileSync, writeFileSync } from 'node:fs'; const f='src/core/engine.ts'; let s=readFileSync(f,'utf8');
const rep=(a,b)=>{ if(s.split(a).length!==2) throw new Error('not once '+a); s=s.replace(a,()=>b); };
rep('export class PdfEngine {', "const Q = new URLSearchParams(location.search), QUEUE = Q.get('queue') !== '0', EARLY = Q.get('early') !== '0';\nexport class PdfEngine {");
rep('this.waiting.set(index, start); queueMicrotask', 'if (!QUEUE) { const job = start(); return () => job.cancel(); }\n    this.waiting.set(index, start); queueMicrotask');
rep('const isFirst = !surface.firstChild; if', 'const isFirst = EARLY && !surface.firstChild; if');
rep('partialFrames: isFirst });', "partialFrames: isFirst });\n    const w = window as any; w.started = (w.started ?? 0) + 1; task.promise.then(() => { w.fullAt ??= performance.now(); w.done = (w.done ?? 0) + 1; }, () => { w.cancelled = (w.cancelled ?? 0) + 1; });");
writeFileSync(f,s);
let m=readFileSync('measure2.mjs','utf8'); m=m.slice(0,m.indexOf('const cases ='))+`const S={}; const cases=['queue=0&early=0','queue=0&early=1','queue=1&early=0','queue=1&early=1'].map((c)=>['angular',c]); cases.push(['ng2','']);
for (let n=0;n<5;n++) for (const [k,c] of n%2?[...cases].reverse():cases) { const p=await open(k,'?renderer=main&'+c+'&src=/heavy.pdf'); if(k!=='ng2') await p.waitForFunction(()=>window.fullAt,null,{timeout:30000}); await p.waitForTimeout(1500); const t0=Date.now(); const s=await scroll(p,k==='ng2'?'.ng2-pdf-viewer-container':'.wj-pdf-scroller',150,60); const x=await p.evaluate(()=>({full:window.fullAt??NaN,n:window.long.length,worst:Math.max(0,...window.long),started:window.started??NaN,done:window.done??NaN,cancelled:window.cancelled??0})); (S[k+' '+c]??=[]).push({first:p.first,...s,...x,wall:Date.now()-t0}); await p.context().close(); }
const F=['first','full','p95','max','blocked','n','worst','started','done','cancelled','wall']; console.log(F.join(' | ')); for (const [k,a] of Object.entries(S)) console.log(k.padEnd(26),F.map(f=>med(a.map(x=>x[f])).toFixed(0)).join(' | '),' blocked all:',a.map(x=>x.blocked.toFixed(0)).join(','));
await browser.close(); servers.forEach((s)=>s.close());`;
writeFileSync('measure4.mjs',m);

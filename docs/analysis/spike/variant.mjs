import { readFileSync, writeFileSync } from 'node:fs'; const f='src/core/engine.ts'; let s=readFileSync(f,'utf8');
const rep=(a,b)=>{ if(s.split(a).length!==2) throw new Error('not once '+a); s=s.replace(a,()=>b); };
rep('partialFrames: isFirst });', "partialFrames: isFirst && new URLSearchParams(location.search).get('partial') !== '0' });\n    const w = window as any; task.promise.then(() => { w.fullAt ??= performance.now(); w.done = (w.done ?? 0) + 1; }, () => { w.cancelled = (w.cancelled ?? 0) + 1; });");
writeFileSync(f,s);
let m=readFileSync('measure2.mjs','utf8');
const i=m.indexOf('const cases ='); m=m.slice(0,i)+`const S={}; const cases=[['worker','1'],['worker','0'],['main','1'],['main','0']];
for (let n=0;n<5;n++) for (const [r,partial] of n%2?[...cases].reverse():cases) { const p=await open('angular','?renderer='+r+'&partial='+partial+'&src=/heavy.pdf'); await p.waitForFunction(()=>window.fullAt,null,{timeout:30000}); const load=await p.evaluate(()=>({full:window.fullAt,loadBlocked:window.long.reduce((a,b)=>a+b,0),worst:Math.max(0,...window.long)})); const s=await scroll(p,'.wj-pdf-scroller',150,60); const c=await p.evaluate(()=>({done:window.done??0,cancelled:window.cancelled??0})); (S[r+' partial='+partial]??=[]).push({first:p.first,...load,...s,...c}); await p.context().close(); }
const F=['first','full','loadBlocked','worst','p95','max','blocked','done','cancelled']; console.log(F.join(' | ')); for (const [k,a] of Object.entries(S)) console.log(k.padEnd(20),F.map(f=>med(a.map(x=>x[f])).toFixed(0)).join(' | '));
await browser.close(); servers.forEach((s)=>s.close());`;
writeFileSync('measure3.mjs',m);

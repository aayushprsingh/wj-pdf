import { PDFDocument, PDFName } from 'pdf-lib'; import { writeFileSync } from 'node:fs';
const d = await PDFDocument.create(); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 40; i++) { const p = d.addPage([842, 595]); let c = '0.3 w\n'; for (let k = 0; k < 40000; k++) c += `${r().toFixed(2)} ${r().toFixed(2)} ${r().toFixed(2)} RG ${(r() * 842).toFixed(1)} ${(r() * 595).toFixed(1)} m ${(r() * 842).toFixed(1)} ${(r() * 595).toFixed(1)} ${(r() * 842).toFixed(1)} ${(r() * 595).toFixed(1)} ${(r() * 842).toFixed(1)} ${(r() * 595).toFixed(1)} c S\n`; p.node.set(PDFName.of('Contents'), d.context.register(d.context.flateStream(c))); }
writeFileSync('public/heavy.pdf', await d.save());

import { PDFDocument, StandardFonts, rgb, PDFName, PDFString } from 'pdf-lib'; import { writeFileSync } from 'node:fs'; import { deflateSync } from 'node:zlib';
const doc = await PDFDocument.create(); const f = await doc.embedFont(StandardFonts.TimesRoman), b = await doc.embedFont(StandardFonts.HelveticaBold);
const words = 'signal angular page render worker canvas layer scroll zoom memory text search native component effect resource'.split(' ');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sizes = [[595, 842], [595, 842], [842, 595], [595, 842], [842, 1191]]; const pages = [];
for (let i = 0; i < 500; i++) { const [w, h] = sizes[i % 5]; const p = doc.addPage([w, h]); pages.push(p);
  p.drawText(`Page ${i + 1}`, { x: 40, y: h - 50, size: 24, font: b });
  for (let y = h - 80, n = 0; y > 230; y -= 12, n++) { let s = ''; while (f.widthOfTextAtSize(s, 10) < w - 130) s += words[Math.floor(rnd() * words.length)] + ' '; p.drawText(n === 5 && i % 50 === 0 ? 'the needle is here' : s, { x: 40, y, size: 10, font: f }); }
  for (let k = 0; k < 250; k++) p.drawLine({ start: { x: 40 + rnd() * (w - 80), y: 40 + rnd() * 170 }, end: { x: 40 + rnd() * (w - 80), y: 40 + rnd() * 170 }, thickness: .5, color: rgb(rnd(), rnd(), rnd()) }); }
const link = doc.context.register(doc.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [40, 785, 140, 815], Border: [0, 0, 0], Dest: [pages[299].ref, 'Fit'] })); pages[0].node.set(PDFName.of('Annots'), doc.context.obj([link]));
writeFileSync('public/big.pdf', await doc.save()); console.log('ok');

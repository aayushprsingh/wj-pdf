import { readFileSync, writeFileSync } from 'node:fs'; const f = 'src/core/engine.ts'; let s = readFileSync(f, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('not once: ' + a.slice(0, 60)); s = s.replace(a, () => b); };
// 1. the page is where the anchor is, never old scroll over new offsets
rep("readonly page = computed(() => (this.sizes().length ? pageAt(this.offsets(), this.scrollTop() + 1) + 1 : 1));", "readonly page = signal(1);");
rep("this.scrollTop.set(top); };\n    const ro", "this.scrollTop.set(top); this.page.set(p + 1); };\n    const ro");
rep("this.anchor = { page: 0, part: 0 }; this.sizes.set(Array", "this.anchor = { page: 0, part: 0 }; this.page.set(1); this.sizes.set(Array");
rep("this.anchor = { page: page - 1, part: 0 }; this.scroller", "this.anchor = { page: page - 1, part: 0 }; this.page.set(page); this.scroller");
// 2. one page at a time, the one in view first; the first drawing is shown while it grows
rep("private scroller!: HTMLElement;", `private scroller!: HTMLElement;
  private readonly waiting = new Map<number, () => RenderJob>();
  private running: { index: number; job: RenderJob } | null = null;
  private enqueue(index: number, start: () => RenderJob): () => void {
    this.waiting.set(index, start); queueMicrotask(() => this.next());
    return () => { if (this.waiting.get(index) === start) this.waiting.delete(index); if (this.running?.index === index) this.running.job.cancel(); };
  }
  private next(): void {
    if (this.running || !this.waiting.size) return;
    const current = this.page() - 1, index = [...this.waiting.keys()].sort((a, b) => Math.abs(a - current) - Math.abs(b - current) || b - a)[0];
    const start = this.waiting.get(index)!; this.waiting.delete(index); const job = start(); this.running = { index, job };
    job.promise.catch(() => undefined).then(() => { this.running = null; this.next(); });
  }`);
rep("export class PdfEngine {", "type RenderJob = ReturnType<PDFPageProxy['render']>;\nexport class PdfEngine {");
rep("let task: ReturnType<PDFPageProxy['render']> | undefined;", "let cancel = () => {};");
rep("(scale) => { task?.cancel(); task = this.draw(page, surface, scale); }), () => { task?.cancel(); for", "(scale) => { cancel(); cancel = this.enqueue(index, () => this.draw(page, surface, scale)); }), () => { cancel(); for");
rep("const task = page.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE });", "const isFirst = !surface.firstChild; if (isFirst) surface.append(canvas);\n    const task = page.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE, partialFrames: isFirst });");
rep("for (const c of surface.querySelectorAll('canvas')) { c.width = 0; c.remove(); } surface.append(canvas); }", "for (const c of surface.querySelectorAll('canvas')) if (c !== canvas) { c.width = 0; c.remove(); } surface.append(canvas); }");
writeFileSync(f, s);

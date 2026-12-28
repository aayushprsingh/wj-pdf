import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, effect, input, linkedSignal, model, resource, signal, untracked, viewChild, DestroyRef, inject } from '@angular/core';
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import { GAP, pageAt, pageOffsets, type Size } from './layout';
import { PdfPage } from './pdf-page';

@Component({
  selector: 'wj-pdf-viewer',
  imports: [PdfPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #scroller class="scroller" tabindex="0" role="region" aria-label="PDF" (scroll)="onScroll()">
      @if (doc.hasValue() && viewport().width) {
        <div class="track" [style.height.px]="offsets()[offsets().length - 1]" [style.width.px]="widest()">
          @for (i of visible(); track i) {
            <wj-pdf-page [doc]="doc.value()!" [index]="i" [size]="sizes()[i]" [scale]="scale()" [drawScale]="settled()" [style.top.px]="offsets()[i]" (measured)="measure(i, $event)" (goTo)="goToDest($event)" (drawn)="drawn.set(drawn() + 1)" />
          }
        </div>
      }
    </div>`,
  styles: `:host { display: block; height: 100% } .scroller { height: 100%; overflow: auto; background: #777; overflow-anchor: none } .track { position: relative; margin-inline: auto; min-width: 100% }`,
})
export class PdfViewer {
  readonly src = input.required<string>();
  readonly page = model(1);
  readonly zoom = model<number | 'page-width'>('page-width');
  readonly drawn = signal(0);
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');
  readonly viewport = signal<Size>({ width: 0, height: 0 });
  private readonly scrollTop = signal(0);

  readonly doc = resource({
    params: () => this.src(),
    loader: async ({ params, abortSignal }) => {
      const task = getDocument({ url: params, cMapUrl: '/pdfjs/cmaps/', standardFontDataUrl: '/pdfjs/standard_fonts/', wasmUrl: '/pdfjs/wasm/', iccUrl: '/pdfjs/iccs/' });
      abortSignal.addEventListener('abort', () => void task.destroy());
      const doc = await task.promise;
      const vp = (await doc.getPage(1)).getViewport({ scale: 1 });
      return Object.assign(doc, { firstSize: { width: vp.width, height: vp.height } }) as PDFDocumentProxy & { firstSize: Size };
    },
  });
  readonly sizes = linkedSignal<Size[]>(() => { const d = this.doc.value(); return d ? Array.from({ length: d.numPages }, () => d.firstSize) : []; });
  readonly widest = computed(() => this.sizes().reduce((m, s) => Math.max(m, s.width), 0) * this.scale());
  readonly scale = computed(() => { const z = this.zoom(); return z === 'page-width' ? (this.viewport().width - 24) / (this.sizes()[0]?.width ?? 600) : z; });
  readonly settled = signal(1);
  readonly offsets = computed(() => pageOffsets(this.sizes(), this.scale()));
  readonly visible = computed<number[]>(() => {
    const o = this.offsets(), n = this.sizes().length; if (!n) return [];
    const first = Math.max(0, pageAt(o, this.scrollTop()) - 1), last = Math.min(n - 1, pageAt(o, this.scrollTop() + this.viewport().height) + 1);
    return Array.from({ length: last - first + 1 }, (_, k) => first + k);
  }, { equal: (a, b) => a.length === b.length && a[0] === b[0] });
  private anchor = { page: 0, part: 0 };

  constructor() {
    const destroyRef = inject(DestroyRef);
    // A loaded document is not aborted by the resource: whoever replaces it has to destroy it.
    effect((onCleanup) => { const d = this.doc.value(); if (d) onCleanup(() => void d.loadingTask.destroy()); });
    effect((onCleanup) => { const s = this.scale(); if (untracked(this.drawn) === 0) { this.settled.set(s); return; } const t = setTimeout(() => this.settled.set(s), 150); onCleanup(() => clearTimeout(t)); });
    effect(() => { this.src(); this.anchor = { page: 0, part: 0 }; });
    afterRenderEffect(() => {
      const el = this.scroller().nativeElement; const ro = new ResizeObserver(() => this.viewport.set({ width: el.clientWidth, height: el.clientHeight })); ro.observe(el); destroyRef.onDestroy(() => ro.disconnect());
    });
    // Sizes learnt late and zoom move the pages: the page under the eye stays where it was.
    afterRenderEffect({ write: () => { const o = this.offsets(); if (o.length < 2) return; const { page, part } = this.anchor; const top = o[page] + part * (o[page + 1] - o[page]); const el = this.scroller().nativeElement; if (Math.abs(el.scrollTop - top) > 1) el.scrollTop = top; } });
    effect(() => { const p = this.page() - 1; if (p !== untracked(() => pageAt(this.offsets(), this.scrollTop() + 1)) && untracked(this.sizes).length) this.scrollToPage(p); });
  }
  onScroll() {
    const top = this.scroller().nativeElement.scrollTop, o = this.offsets(), p = pageAt(o, top + 1);
    this.anchor = { page: p, part: (top - o[p]) / (o[p + 1] - o[p]) };
    this.scrollTop.set(top); this.page.set(p + 1);
  }
  scrollToPage(i: number) { this.anchor = { page: i, part: 0 }; this.scroller().nativeElement.scrollTop = this.offsets()[i]; }
  measure(i: number, s: Size) { const old = this.sizes()[i]; if (old && (old.width !== s.width || old.height !== s.height)) this.sizes.update((a) => a.with(i, s)); }
  async goToDest(dest: unknown) {
    const d = this.doc.value()!; const explicit = typeof dest === 'string' ? await d.getDestination(dest) : (dest as any[]);
    if (explicit) this.scrollToPage(typeof explicit[0] === 'object' ? await d.getPageIndex(explicit[0]) : explicit[0]);
  }
  /** Search all the pages; the matches of the pages in the DOM are painted with the CSS Custom Highlight API. */
  async find(query: string) {
    const d = this.doc.value()!; const q = query.toLowerCase(); const hits: number[] = [];
    for (let i = 1; i <= d.numPages; i++) { const t = await (await d.getPage(i)).getTextContent(); const s = t.items.map((x: any) => x.str ?? '').join('').toLowerCase(); for (let at = s.indexOf(q); at >= 0; at = s.indexOf(q, at + q.length)) hits.push(i); }
    const ranges: Range[] = [];
    for (const layer of this.scroller().nativeElement.querySelectorAll('.textLayer')) { const w = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode as Text, s = n.data.toLowerCase(); for (let at = s.indexOf(q); at >= 0; at = s.indexOf(q, at + q.length)) { const r = new Range(); r.setStart(n, at); r.setEnd(n, at + q.length); ranges.push(r); } } }
    (CSS as any).highlights.set('wj-pdf-find', new (globalThis as any).Highlight(...ranges));
    return { hits: hits.length, painted: ranges.length };
  }
}

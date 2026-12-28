import { ChangeDetectionStrategy, Component, ElementRef, ViewEncapsulation, afterRenderEffect, computed, inject, input, output, resource, signal, viewChild } from '@angular/core';
import { AnnotationMode, TextLayer, type PDFDocumentProxy } from 'pdfjs-dist';
import type { Size } from './layout';

interface Link { url: string | null; dest: unknown; style: Record<string, string> }

@Component({
  selector: 'wj-pdf-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div #surface class="surface"></div>
    <div #text class="textLayer"></div>
    @for (link of links(); track $index) {
      <a class="link" [style]="link.style" [attr.href]="link.url ?? '#'" (click)="follow($event, link)" aria-label="link"></a>
    }`,
  host: { '[style.--total-scale-factor]': 'scale()', '[style.width.px]': 'size().width * scale()', '[style.height.px]': 'size().height * scale()' },
  styles: `
    wj-pdf-page { position: absolute; left: 0; right: 0; margin-inline: auto; background: #fff; --scale-round-x: 1px; --scale-round-y: 1px }
    .surface, .surface canvas { position: absolute; inset: 0; width: 100%; height: 100% }
    .link { position: absolute }
    .textLayer { position: absolute; inset: 0; overflow: clip; line-height: 1; text-size-adjust: none; transform-origin: 0 0; --min-font-size: 1; --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size)); --min-font-size-inv: calc(1 / var(--min-font-size)) }
    .textLayer :is(span, br) { color: transparent; position: absolute; white-space: pre; cursor: text; transform-origin: 0 0 }
    .textLayer > :not(.markedContent), .textLayer .markedContent span:not(.markedContent) { --font-height: 0; font-size: calc(var(--text-scale-factor) * var(--font-height)); --scale-x: 1; --rotate: 0deg; transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv)) }
    .textLayer .markedContent { display: contents }
    ::highlight(wj-pdf-find) { background: rgb(255 200 0 / .5) }`,
})
export class PdfPage {
  readonly doc = input.required<PDFDocumentProxy>();
  readonly index = input.required<number>();
  readonly scale = input.required<number>();
  /** The zoom once it has settled: the canvas is drawn again only for this one. */
  readonly drawScale = input.required<number>();
  readonly size = input.required<Size>();
  readonly measured = output<Size>();
  readonly goTo = output<unknown>();
  readonly drawn = output<number>();

  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
  private readonly text = viewChild.required<ElementRef<HTMLElement>>('text');
  readonly page = resource({ params: () => ({ doc: this.doc(), n: this.index() + 1 }), loader: ({ params }) => params.doc.getPage(params.n) });
  private readonly annotations = resource({ params: () => this.page.value(), loader: ({ params }) => params.getAnnotations() });
  readonly links = computed<Link[]>(() => {
    const page = this.page.value(), all = this.annotations.value();
    if (!page || !all) return [];
    const vp = page.getViewport({ scale: 1 });
    return all.filter((a: any) => a.subtype === 'Link').map((a: any) => {
      const [x1, y1] = vp.convertToViewportPoint(a.rect[0], a.rect[1]), [x2, y2] = vp.convertToViewportPoint(a.rect[2], a.rect[3]);
      const pc = (v: number, of: number) => `${(100 * v) / of}%`;
      return { url: a.url ?? null, dest: a.dest, style: { left: pc(Math.min(x1, x2), vp.width), top: pc(Math.min(y1, y2), vp.height), width: pc(Math.abs(x2 - x1), vp.width), height: pc(Math.abs(y2 - y1), vp.height) } };
    });
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      const page = this.page.value();
      if (!page) return;
      const vp = page.getViewport({ scale: 1 });
      this.measured.emit({ width: vp.width, height: vp.height });
    });
    afterRenderEffect((onCleanup) => {
      const page = this.page.value(), scale = this.drawScale(), host = this.surface().nativeElement;
      if (!page) return;
      const viewport = page.getViewport({ scale: scale * devicePixelRatio });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width); canvas.height = Math.floor(viewport.height);
      const task = page.render({ canvas, viewport, annotationMode: AnnotationMode.ENABLE });
      // The old drawing stays, stretched by CSS, until the new one is ready.
      task.promise.then(() => { for (const old of host.querySelectorAll('canvas')) { old.width = 0; old.remove(); } host.append(canvas); this.drawn.emit(this.index()); },
        (e: Error) => { if (e.name !== 'RenderingCancelledException') console.error('render', e); });
      onCleanup(() => task.cancel());
    });
    afterRenderEffect((onCleanup) => {
      const page = this.page.value(), container = this.text().nativeElement;
      if (!page) return;
      const layer = new TextLayer({ textContentSource: page.streamTextContent(), container, viewport: page.getViewport({ scale: 1 }) });
      layer.render().catch((e: Error) => { if (e.name !== 'AbortException') console.error('text', e); });
      onCleanup(() => { layer.cancel(); container.replaceChildren(); });
    });
  }
  follow(event: Event, link: Link) { if (!link.url) { event.preventDefault(); this.goTo.emit(link.dest); } }
}

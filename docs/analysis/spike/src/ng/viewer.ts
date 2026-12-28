import { ChangeDetectionStrategy, Component, Directive, ElementRef, Injector, ViewEncapsulation, afterNextRender, afterRenderEffect, effect, inject, input, model, untracked, viewChild, DestroyRef } from '@angular/core';
import { PdfEngine, type Zoom } from '../core/engine';
@Directive({ selector: '[wjPdfPage]' })
class PdfPage {
  readonly index = input.required<number>({ alias: 'wjPdfPage' }); readonly engine = input.required<PdfEngine>();
  constructor() { const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement; effect((onCleanup) => { const e = this.engine(), i = this.index(); e.doc(); onCleanup(untracked(() => e.paint(i, host))); }); }
}
@Component({
  selector: 'wj-pdf-viewer', imports: [PdfPage], changeDetection: ChangeDetectionStrategy.OnPush, encapsulation: ViewEncapsulation.None, styleUrl: '../core/viewer.css',
  template: `<div #scroller class="wj-pdf-scroller" tabindex="0" role="region" aria-label="PDF"><div class="wj-pdf-track" [style.height.px]="engine.offsets().at(-1)" [style.width.px]="engine.width()">
    @for (i of engine.visible(); track i) { <div class="wj-pdf-page" [wjPdfPage]="i" [engine]="engine" [style.--total-scale-factor]="engine.scale()" [style.top.px]="engine.offsets()[i]" [style.width.px]="engine.sizes()[i].width * engine.scale()" [style.height.px]="engine.sizes()[i].height * engine.scale()"></div> }
  </div></div>`,
})
export class PdfViewer {
  readonly src = input.required<string>(); readonly assets = input('/pdfjs/'); readonly page = model(1); readonly zoom = model<Zoom>('page-width');
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller'); private readonly injector = inject(Injector);
  readonly engine = new PdfEngine((read, act) => { const ref = effect(() => { const v = read(); untracked(() => act(v)); }, { injector: this.injector, manualCleanup: true }); return () => ref.destroy(); });
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => { const stop = this.engine.attach(this.scroller().nativeElement); destroy.onDestroy(stop); });
    effect((onCleanup) => { const src = this.src(), assets = this.assets(); onCleanup(untracked(() => this.engine.load(src, assets))); });
    effect(() => this.engine.zoom.set(this.zoom()));
    effect(() => this.page.set(this.engine.page()));
    effect(() => { const p = this.page(); untracked(() => this.engine.goTo(p)); });
    afterRenderEffect(() => { this.engine.offsets(); this.engine.keepPlace(); });
  }
}

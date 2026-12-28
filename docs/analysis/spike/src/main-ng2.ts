import { GlobalWorkerOptions } from 'pdfjs-dist';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core'; import { bootstrapApplication } from '@angular/platform-browser'; import { PdfViewerComponent } from 'ng2-pdf-viewer';
const q = new URLSearchParams(location.search); if (q.get('renderer') === 'worker') GlobalWorkerOptions.rendererSrc = '/pdfjs/build/pdf.renderer.min.mjs'; (window as any).pdfWorkerSrc = '/pdfjs/build/pdf.worker.min.mjs';
@Component({ selector: 'app-root', imports: [PdfViewerComponent], changeDetection: ChangeDetectionStrategy.OnPush, styles: `:host{display:block;height:100vh} pdf-viewer{display:block;height:100%;position:relative}`, template: `@if (open()) { <pdf-viewer [src]="src()" [(page)]="page" [original-size]="false" c-maps-url="/pdfjs/cmaps/" /> }` })
class App { src = signal(q.get('src') ?? '/big.pdf'); page = signal(1); open = signal(true); constructor() { (window as any).app = { page: () => this.page(), setPage: (p: number) => this.page.set(p), setSrc: (s: string) => this.src.set(s), close: () => this.open.set(false) }; } }
bootstrapApplication(App).catch(console.error);

import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { GlobalWorkerOptions } from 'pdfjs-dist';
import { PdfViewer } from './pdf-viewer';
const q = new URLSearchParams(location.search);
GlobalWorkerOptions.workerSrc = '/pdfjs/build/pdf.worker.min.mjs';
if (q.get('renderer') !== 'main') GlobalWorkerOptions.rendererSrc = '/pdfjs/build/pdf.renderer.min.mjs';
@Component({ selector: 'app-root', imports: [PdfViewer], changeDetection: ChangeDetectionStrategy.OnPush, styles: `:host{display:block;height:100vh}`,
  template: `@if (open()) { <wj-pdf-viewer [src]="src()" [(page)]="page" [(zoom)]="zoom" /> }` })
class App {
  readonly src = signal(q.get('src') ?? '/big.pdf'); readonly page = signal(1); readonly zoom = signal<number | 'page-width'>('page-width'); readonly open = signal(true);
  readonly viewer = viewChild(PdfViewer);
  constructor() { (window as any).app = this; }
}
bootstrapApplication(App).catch(console.error);

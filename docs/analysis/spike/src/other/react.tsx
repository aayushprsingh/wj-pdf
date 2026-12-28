import { StrictMode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'; import { createRoot } from 'react-dom/client';
import { onWrite } from '#signals'; import { PdfEngine, configure, type Zoom } from '../core/engine'; import { watch } from './watch'; import '../core/viewer.css';
const subscribe = (run: () => void) => { const off = onWrite(run); return () => void off(); }; const useSignal = <V,>(s: () => V) => useSyncExternalStore(subscribe, s);
function Page({ engine, index }: { engine: PdfEngine; index: number }) {
  const host = useRef<HTMLDivElement>(null), doc = useSignal(engine.doc), scale = useSignal(engine.scale), size = useSignal(engine.sizes)[index], top = useSignal(engine.offsets)[index];
  useEffect(() => engine.paint(index, host.current!), [engine, index, doc]);
  return <div ref={host} className="wj-pdf-page" style={{ '--total-scale-factor': scale, top, width: (size?.width ?? 0) * scale, height: (size?.height ?? 0) * scale } as any} />;
}
export function PdfViewer({ src, assets = '/pdfjs/', page, onPageChange, zoom = 'page-width' }: { src: string; assets?: string; page?: number; onPageChange?: (p: number) => void; zoom?: Zoom }) {
  const [engine] = useState(() => new PdfEngine(watch)), scroller = useRef<HTMLDivElement>(null), offsets = useSignal(engine.offsets), width = useSignal(engine.width), visible = useSignal(engine.visible), current = useSignal(engine.page);
  useEffect(() => engine.attach(scroller.current!), [engine]); useEffect(() => engine.load(src, assets), [engine, src, assets]); useEffect(() => engine.zoom.set(zoom), [engine, zoom]);
  useLayoutEffect(() => engine.keepPlace(), [engine, offsets]); useEffect(() => onPageChange?.(current), [current]); useEffect(() => { if (page) engine.goTo(page); }, [engine, page]);
  return <div ref={scroller} className="wj-pdf-scroller" tabIndex={0} role="region" aria-label="PDF"><div className="wj-pdf-track" style={{ height: offsets.at(-1), width }}>{visible.map((i) => <Page key={i} engine={engine} index={i} />)}</div></div>;
}
const q = new URLSearchParams(location.search); configure('/pdfjs/', q.get('renderer') !== 'main');
function App() { const [src, setSrc] = useState(q.get('src') ?? '/big.pdf'), [page, setPage] = useState(1), [zoom, setZoom] = useState<Zoom>('page-width'), [open, setOpen] = useState(true); (window as any).app = { page: () => page, setPage, setZoom, setSrc, close: () => setOpen(false) }; return <div style={{ height: '100vh' }}>{open && <PdfViewer src={src} page={page} onPageChange={setPage} zoom={zoom} />}</div>; }
createRoot(document.querySelector('app-root')!).render(<StrictMode><App /></StrictMode>);

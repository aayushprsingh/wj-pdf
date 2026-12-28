// Pure layout logic: no Angular, no DOM.
export interface Size { width: number; height: number }
export const GAP = 10;
export function pageOffsets(sizes: readonly Size[], scale: number): Float64Array {
  const offsets = new Float64Array(sizes.length + 1);
  for (let i = 0; i < sizes.length; i++) offsets[i + 1] = offsets[i] + sizes[i].height * scale + GAP;
  return offsets;
}
export function pageAt(offsets: Float64Array, y: number): number {
  let lo = 0, hi = offsets.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (offsets[mid] <= y) lo = mid; else hi = mid - 1; }
  return Math.max(0, lo);
}

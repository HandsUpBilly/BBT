import type { Position } from './types';

// Fit the active group with breathing room, never zoom past twice the
// normal board size. Work in grid units so portrait and reversal agree.
export function followFrame(points: Position[], portrait: boolean, width: number, height: number) {
  const across = portrait ? 15 : 26;
  const down = portrait ? 26 : 15;
  const span = (values: number[]) => Math.max(...values) - Math.min(...values) + 4;
  const cols = span(points.map(p => p.col));
  const rows = span(points.map(p => p.row));
  const fit = Math.min(width / across, height / down);
  const cell = Math.min(width / (portrait ? cols : rows), height / (portrait ? rows : cols));
  return Math.max(1, Math.min(2, cell / fit));
}

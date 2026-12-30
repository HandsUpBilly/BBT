import { useLayoutEffect, type RefObject } from 'react';
import type { GameState, Position } from './types';
import { fromKey } from './bfs';

function centre(points: number[], size: number, margin: number, anchor: number) {
  const lo = Math.min(...points), hi = Math.max(...points);
  return (hi - lo + 2 * margin < size ? (lo + hi) / 2 : anchor) - size / 2;
}

// Only committed changes trigger a pan. Hovering a candidate must never
// slide it away from a pointer or a second tap.
export function useFollowPlay(
  board: RefObject<HTMLDivElement | null>, state: GameState, enabled: boolean,
  motion: boolean, portrait: boolean, reverse: boolean, branch?: string,
) {
  const pending = state.pendingBlockResolution;
  const selected = state.pieces.find(p => p.id === state.selectedPieceId);
  const carrier = state.pieces.find(p => p.hasBall);
  const anchor = pending?.chainFrom ?? pending?.defenderFrom ?? state.committedPath.at(-1)
    ?? selected?.position ?? state.actionLog.at(-1)?.to ?? carrier?.position ?? state.ballPosition;
  const origin = selected?.position;
  const targets = Array.from(state.pushTargetKeys).join(';');
  const col = anchor?.col, row = anchor?.row;
  const fromCol = origin?.col, fromRow = origin?.row;
  useLayoutEffect(() => {
    const pitch = board.current, viewport = pitch?.parentElement;
    if (!enabled || !pitch || !viewport || col === undefined || row === undefined) return;
    const cell = (p: Position) => pitch.querySelector<HTMLElement>(
      '[data-col="' + p.col + '"][data-row="' + p.row + '"]',
    );
    const focus = cell({ col, row });
    if (!focus) return;
    const bounds = viewport.getBoundingClientRect();
    const rect = focus.getBoundingClientRect();
    const points = targets ? targets.split(';').map(fromKey)
      : fromCol !== undefined && fromRow !== undefined ? [{ col: fromCol, row: fromRow }] : [];
    const boxes = [rect];
    for (const point of points) {
      const other = cell(point);
      if (other) boxes.push(other.getBoundingClientRect());
    }
    const x = (b: DOMRect) => b.left + b.width / 2 - bounds.left;
    const y = (b: DOMRect) => b.top + b.height / 2 - bounds.top;
    const dx = centre(boxes.map(x), bounds.width, rect.width, x(rect));
    const dy = centre(boxes.map(y), bounds.height, rect.height, y(rect));
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    viewport.scrollBy?.({
      left: dx, top: dy,
      behavior: motion && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
    });
  }, [board, enabled, motion, portrait, reverse, branch, col, row, fromCol, fromRow, targets]);
}

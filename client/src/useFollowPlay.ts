import { followFrame } from './followFrame';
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
  const last = state.actionLog.at(-1);
  const group = pending ? [...state.pushTargetKeys] : state.isPassTargeting ? [...state.passReceiverKeys]
    : state.isHandoffTargeting ? [...state.handoffTargets]
    : state.isBlockTargeting ? [...state.blockTargets] : state.isFoulTargeting ? [...state.foulTargets]
    : !selected && last ? [last.from.col + ',' + last.from.row] : [];
  if (origin && !pending) group.push(origin.col + ',' + origin.row);
  const targets = group.join(';');
  useLayoutEffect(() => {
    const pitch = board.current;
    if (!enabled || !pitch) return;
    pitch.setAttribute('data-tracking', 'true');
    return () => {
      pitch.removeAttribute('data-tracking');
      pitch.style.removeProperty('--camera-zoom');
    };
  }, [board, enabled]);
  const col = anchor?.col, row = anchor?.row;

  useLayoutEffect(() => {
    const pitch = board.current, viewport = pitch?.parentElement;
    if (!enabled || !pitch || !viewport || col === undefined || row === undefined) return;
    const cell = (p: Position) => pitch.querySelector<HTMLElement>(
      '[data-col="' + p.col + '"][data-row="' + p.row + '"]',
    );
    const focus = cell({ col, row });
    if (!focus) return;
    const points = targets ? targets.split(';').map(fromKey) : [];
    const cells = points.map(cell).filter((node): node is HTMLElement => !!node);
    const animate = motion && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let ticket = 0;
    function frame() {
      if (!viewport || !pitch || !focus || col === undefined || row === undefined) return;
      const bounds = viewport.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const start = Number(pitch.style.getPropertyValue('--camera-zoom')) || 1;
      const finish = followFrame([{ col, row }, ...points], portrait, bounds.width, bounds.height);
      const startX = viewport.scrollLeft, startY = viewport.scrollTop;
      const time = performance.now();
      cancelAnimationFrame(ticket);
      const move = (now: number) => {
        const t = animate ? 1 - (1 - Math.min(1, Math.max(0, (now-time) / 340))) ** 3 : 1;
        pitch.style.setProperty('--camera-zoom', String(start + (finish-start)*t));
        const rect = focus.getBoundingClientRect();
        const boxes = [rect, ...cells.map(other => other.getBoundingClientRect())];
        const x = (b: DOMRect) => b.left + b.width / 2 - bounds.left;
        const y = (b: DOMRect) => b.top + b.height / 2 - bounds.top;
        const dx = centre(boxes.map(x), bounds.width, rect.width, x(rect));
        const dy = centre(boxes.map(y), bounds.height, rect.height, y(rect));
        viewport.scrollBy?.({
          left: dx*t + (startX-viewport.scrollLeft)*(1-t),
          top: dy*t + (startY-viewport.scrollTop)*(1-t),
          behavior: 'instant',
        });
        if (t < 1) ticket = requestAnimationFrame(move);
      };
      move(time);
    }
    frame();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(frame);
    observer?.observe(viewport);
    return () => { cancelAnimationFrame(ticket); observer?.disconnect(); };
  }, [board, enabled, motion, portrait, reverse, branch, col, row, targets]);
}

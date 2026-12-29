// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { makeEmptyState } from './useGameState';
import { useFollowPlay } from './useFollowPlay';

it('pans only the pitch, tracks the chain and ignores previews and manual override', () => {
  const viewport = document.createElement('main');
  const board = { current: document.createElement('div') };
  viewport.append(board.current);
  viewport.scrollBy = vi.fn();
  viewport.getBoundingClientRect = () => new DOMRect(10, 20, 200, 300);
  for (let i = 0; i < 3; i++) {
    const cell = document.createElement('div');
    cell.dataset.col = '4';
    cell.dataset.row = String(i);
    cell.getBoundingClientRect = () => new DOMRect(200 + 30*i, 400, 30, 30);
    board.current.append(cell);
  }
  const start = makeEmptyState();
  start.ballPosition = { col: 4, row: 0 };
  const { rerender, unmount } = renderHook(({ state, enabled }) =>
    useFollowPlay(board, state, enabled, false, true, false),
    { initialProps: { state: start, enabled: false } });
  expect(viewport.scrollBy).not.toHaveBeenCalled();
  rerender({ state: start, enabled: true });
  expect(viewport.scrollBy).toHaveBeenLastCalledWith({ left: 105, top: 245, behavior: 'instant' });
  rerender({ state: { ...start, pathPreview: [] }, enabled: true });
  expect(viewport.scrollBy).toHaveBeenCalledTimes(1);
  const chain = { ...start, pushTargetKeys: new Set(['4,2']), pendingBlockResolution: {
    attackerId: 'a', defenderId: 'b', defenderFrom: start.ballPosition, chainFrom: { col: 4, row: 1 },
    resolvedFace: 'push' as const, defenderFalls: false, offerFollowUp: true, isBlitz: false,
  } };
  rerender({ state: chain, enabled: true });
  expect(viewport.scrollBy).toHaveBeenLastCalledWith({ left: 150, top: 245, behavior: 'instant' });
  rerender({ state: start, enabled: false });
  expect(viewport.scrollBy).toHaveBeenCalledTimes(2);
  unmount();
});

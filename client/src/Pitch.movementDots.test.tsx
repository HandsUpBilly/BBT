// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Pitch } from './Pitch';
import { makeEmptyState } from './useGameState';

const pos = (row: number) => ({ col: 5, row });
const step = (row: number, risky = false) => ({
  pos: pos(row), isGfi: risky, requiresDodge: risky,
  dodgeTarget: risky ? 3 : null, pickupTarget: null,
});

it.each(['portrait', 'landscape'] as const)('updates movement dots without masking rolls or input in %s', orientation => {
  const onSquareClick = vi.fn();
  const props = { orientation, onSquareClick, onPieceClick: vi.fn(), onSquareHover: vi.fn(), onSquareLeave: vi.fn() };
  const state = makeEmptyState();
  state.pathPreview = [step(4), step(5, true), step(6)];
  const { container, rerender, unmount } = render(<Pitch {...props} state={state} />);
  const cell = (row: number) => container.querySelector<HTMLElement>(`[data-col="5"][data-row="${row}"]`)!;
  expect(cell(4).querySelector('.route-dot--preview')).toBeTruthy();
  expect(cell(5).querySelector('.route-dot--offset.route-dot--rush.route-dot--dodge')).toBeTruthy();
  expect(cell(5).querySelectorAll('.square__roll-die')).toHaveLength(2);
  expect(cell(6).querySelector('.route-dot--destination')).toBeTruthy();
  fireEvent.click(cell(6));
  expect(onSquareClick).toHaveBeenCalledWith(5, 6);

  const walked = { ...state, pathPreview: [], walkedSquares: [pos(4), pos(5)], committedPath: [pos(5)] };
  rerender(<Pitch {...props} state={walked} />);
  expect(cell(4).querySelector('.route-dot--walked')).toBeTruthy();
  expect(cell(5).querySelector('.route-dot--waypoint + .step-num')?.textContent).toBe('2');
  expect(container.querySelector('.route-dot--destination')).toBeNull();
  rerender(<Pitch {...props} state={{ ...walked, pathPreview: [step(4)] }} />);
  expect(cell(4).querySelectorAll('.route-dot')).toHaveLength(1);
  expect(cell(4).querySelector('.route-dot--destination')).toBeTruthy();
  const history = makeEmptyState();
  history.actionLog = [4, 5].map(row => ({
    kind: 'move', pieceName: 'Runner', pieceRole: 'lineman',
    from: pos(row - 1), to: pos(row), steps: 1, dodgeTarget: null,
    isGfi: false, actionProb: 1, cumulativeProb: 1,
  }));
  rerender(<Pitch {...props} state={history} />);
  expect(cell(3).querySelector('.trail-start-marker')?.textContent).toBe('1');
  expect(cell(3).querySelector('.route-dot')).toBeNull();
  expect(cell(4).querySelector('.route-dot--history')).toBeTruthy();
  rerender(<Pitch {...props} state={makeEmptyState()} />);
  expect(container.querySelector('.route-dot')).toBeNull();
  unmount();
});

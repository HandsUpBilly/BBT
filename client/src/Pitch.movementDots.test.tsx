// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Pitch } from './Pitch';
import { applyClick, makeEmptyState } from './useGameState';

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

it('stages the actual bent route, cancels on reset and never delays the game state', () => {
  const state = makeEmptyState();
  state.pieces = [{
    id: 'runner', team: 'human', name: 'Runner', position: pos(3),
    ma: 8, st: 3, ag: 3, pa: 3, av: 9, skills: [], activated: false, hasBall: true, down: false,
  }];
  const props = { onSquareClick: vi.fn(), onPieceClick: vi.fn(), onSquareHover: vi.fn(), onSquareLeave: vi.fn() };
  const { container, rerender, unmount } = render(<Pitch {...props} state={state} />);
  const grid = container.querySelector<HTMLElement>('.pitch__grid')!;
  const calls: { target: Element; frames: Keyframe[]; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn> }[] = [];
  const original = HTMLElement.prototype.animate;
  HTMLElement.prototype.animate = function (frames, options) {
    const cancel = vi.fn();
    calls.push({ target: this, frames: frames as Keyframe[], options: options as KeyframeAnimationOptions, cancel });
    return { cancel } as unknown as Animation;
  };
  try {
    const tip = { col: 7, row: 8 };
    const planned = applyClick(applyClick(applyClick(state, pos(3)), pos(6)), tip);
    rerender(<Pitch {...props} state={planned} />);
    const staged = calls.filter(c => c.target.matches('.route-dot--walked'));
    expect(staged).toHaveLength(5);
    expect(staged[0].options.delay).toBeLessThan(staged[4].options.delay!);
    const beforeCommit = calls.length;
    const final = applyClick(planned, tip);
    rerender(<Pitch {...props} state={final} />);
    expect(staged.every(c => c.cancel.mock.calls.length === 1)).toBe(true);
    const runner = calls.find(c => c.target.matches('.piece'))!;
    expect(runner.frames).toHaveLength(6);
    expect(runner.options.easing).toBe('linear');
    expect(grid.querySelector('[data-col="7"][data-row="8"] .piece')).toBe(runner.target);
    const trail = calls.slice(beforeCommit).filter(c => c.target.matches('.route-dot--history'));
    expect(trail).toHaveLength(4);
    expect(trail[2].options.delay).toBe(Number(runner.options.duration) * 3 / 5);
    rerender(<Pitch {...props} state={state} />);
    expect(calls.every(c => c.cancel.mock.calls.length === 1)).toBe(true);
    expect(grid.querySelector('.route-dot')).toBeNull();
  } finally {
    unmount();
    if (original) HTMLElement.prototype.animate = original;
    else Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  }
});

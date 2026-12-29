// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { applyPassTarget, applyHandoffTarget, applyClick, applySquareHover, makeEmptyState } from './useGameState';
import { RouteReadout } from './RouteReadout';

it('projects only the remaining risks and agrees with the committed line', () => {
  const state = makeEmptyState();
  const pos = (row: number) => ({ col: 5, row });
  state.pieces = [{
    id: 'a', team: 'human', name: 'Runner', position: pos(8), ma: 1,
    st: 3, ag: 3, pa: 3, av: 9, skills: [], activated: false, down: false, hasBall: false,
  }];
  state.ballPosition = pos(7);
  const planned = applyClick(applyClick(state, pos(8)), pos(7));
  const preview = applySquareHover(planned, pos(6));
  const { container, unmount } = render(<RouteReadout state={preview} />);
  const values = Array.from(container.querySelectorAll('b'), node => node.textContent);
  const committed = applyClick(preview, pos(6));
  const pct = (value: number) => Math.round(value * 1000) / 10 + '%';
  expect(planned.actionLog.at(-1)!.cumulativeProb).toBeLessThan(1);
  expect(values).toEqual([pct(planned.actionLog.at(-1)!.cumulativeProb), '83.3%', pct(committed.actionLog.at(-1)!.cumulativeProb)]);
  expect(container.textContent).toContain('Rush 2+');
  unmount();
});

it('shows every roll on one square and accounts for remaining Dodge rerolls', () => {
  const state = makeEmptyState();
  state.selectedPieceId = 'a';
  state.pieces = [{
    id: 'a', team: 'human', name: 'Runner', position: { col: 5, row: 7 }, ma: 6,
    st: 3, ag: 3, pa: 3, av: 9, skills: ['Dodge'], activated: false, down: false, hasBall: false,
  }];
  state.pathPreview = [{ pos: { col: 5, row: 6 }, requiresDodge: true, dodgeTarget: 3, isGfi: true, pickupTarget: 2 }];
  const { container, rerender, unmount } = render(<RouteReadout state={state} />);
  expect(container.textContent).toContain('Dodge 3+ · Rush 2+ · Pickup 2+');
  expect(container.textContent).toContain('46.3%');
  rerender(<RouteReadout state={{ ...state, dodgeRerollAvailability: 1 }} />);
  expect(container.textContent).toContain('Dodge reroll included');
  expect(container.textContent).toContain('61.7%');
  unmount();
});

it.each(['pass', 'handoff'] as const)('previews %s and catch without changing either player', kind => {
  const pos = (row: number) => ({ col: 5, row });
  const state = makeEmptyState();
  state.pieces = ['Thrower', 'Receiver'].map((name, i) => ({
    id: name, name, team: 'human', position: pos(7 + i), ma: 6, ag: 3, pa: 2, st: 3, av: 9,
    skills: [], hasBall: i === 0, down: false, activated: false,
  }));
  state.selectedPieceId = 'Thrower';
  state.isPassTargeting = kind === 'pass';
  state.isHandoffTargeting = kind === 'handoff';
  state.passRangeKeys.set('5,8', 'quick');
  state.passReceiverKeys.add('5,8');
  state.handoffTargets.add('5,8');
  const projected = (kind === 'pass' ? applyPassTarget : applyHandoffTarget)(state, pos(8));
  const ui = render(<RouteReadout state={state} transfer={{ kind, position: pos(8) }} />);
  expect(state.actionLog).toHaveLength(0);
  expect(state.pieces[0].hasBall).toBe(true);
  expect(ui.container.textContent).toContain('Receiver');
  expect(ui.container.querySelectorAll('b')[2].textContent).toBe(Math.round(projected.actionLog.at(-1)!.cumulativeProb * 1000) / 10 + '%');
  ui.rerender(<RouteReadout state={projected} />);
  expect(ui.getByRole('status').textContent).toContain('Receiver');
  ui.unmount();
});

it('restores the viewed line’s odds when switching between a pickup and a rush', () => {
  const state = makeEmptyState();
  const pos = (row: number) => ({ col: 5, row });
  state.pieces = [{
    id: 'a', team: 'human', name: 'Runner', position: pos(8), ma: 1,
    st: 3, ag: 3, pa: 3, av: 9, skills: [], activated: false, down: false, hasBall: false,
  }];
  state.ballPosition = pos(7);
  const selected = applyClick(state, pos(8));
  const pickup = applySquareHover(selected, pos(7));
  const rush = applySquareHover(applyClick(selected, pos(7)), pos(6));
  const ui = render(<RouteReadout state={pickup} />);
  const odds = () => Array.from(ui.container.querySelectorAll('b'), node => node.textContent);
  try {
    expect(odds()).toEqual(['100%', '66.7%', '66.7%']);
    ui.rerender(<RouteReadout state={rush} />);
    expect(odds()).toEqual(['66.7%', '83.3%', '55.6%']);
    ui.rerender(<RouteReadout state={pickup} />);
    expect(odds()).toEqual(['100%', '66.7%', '66.7%']);
    expect(ui.container.textContent).toContain('Pickup 3+');
    expect(ui.container.textContent).not.toContain('Rush');
  } finally {
    ui.unmount();
  }
});

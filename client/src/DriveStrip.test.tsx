// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { DriveStrip } from './DriveStrip';
import { ReplayDice } from './ReplayDice';
import { followFrame } from './followFrame';
import { pitchCalls } from './pitchCalls';
import { applyClick, applySquareHover, makeScenarioState } from './useGameState';
import type { Scenario } from './types';

afterEach(cleanup);
const pos = (row: number) => ({ col: 7, row });
const scenario: Scenario = { id: 'drive', name: 'Drive', description: '', activeTeam: 'human',
  pieces: [{ id: 'runner', name: 'Runner', team: 'human', position: pos(8), hasBall: true,
    ma: 1, st: 3, ag: 3, pa: 3, av: 8, skills: [] }] };

it('tracks the viewed log and shows only outstanding rush risk, including after rollback', () => {
  const start = makeScenarioState(scenario);
  const plotted = applyClick(applyClick(start, pos(8)), pos(6));
  const preview = applySquareHover(plotted, pos(5));
  const ui = render(<DriveStrip state={preview} tutorial />);
  expect(ui.getByText('Tutorial')).toBeTruthy();
  expect(ui.getByText('Turnover 16.7%')).toBeTruthy();
  expect(ui.getAllByRole('listitem')).toHaveLength(2);
  ui.rerender(<DriveStrip state={start} tutorial={false} />);
  expect(ui.queryByText('Tutorial')).toBeNull();
  expect(ui.queryAllByRole('listitem')).toHaveLength(0);
  expect(ui.getByText('Ready')).toBeTruthy();
  expect(ui.queryByText(/Turnover/)).toBeNull();
});

it('shows each target and only the recorded skill contribution without sampling dice', () => {
  const initial = makeScenarioState(scenario);
  const move = applyClick(applyClick(initial, pos(8)), pos(6)).actionLog.at(-1)!;
  if (move.kind !== 'move') throw new Error('No movement');
  const entry = { ...move, dodgeTarget: 3, dodgeSkillReroll: true, pickupTarget: 4 };
  const snapshot = JSON.stringify(entry);
  const ui = render(<ReplayDice entry={entry} />);
  expect(ui.getByText('Dodge reroll included')).toBeTruthy();
  expect(ui.container.querySelectorAll('.replay-die')).toHaveLength(3);
  expect(pitchCalls([entry]).map(c => c.label)).toEqual(['Dodge','Rush','Pick-up']);
  expect(JSON.stringify(entry)).toBe(snapshot);
});

it('frames close decisions tightly and pulls back for a distant receiver in either orientation', () => {
  for (const portrait of [true, false]) {
    const zoom = (row: number) => followFrame([pos(0),pos(row)], portrait, portrait ? 300 : 520, portrait ? 520 : 300);
    expect(zoom(1)).toBe(2);
    expect(zoom(16)).toBeCloseTo(1.3);
    expect(zoom(25)).toBe(1);
  }
});

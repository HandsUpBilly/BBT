// @vitest-environment jsdom
import { act, fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { branchStrip, startRun } from './branchRun';
import { applyClick, makeScenarioState } from './useGameState';
import { ActionLogMenu } from './ActionLogMenu';
import type { Scenario } from './types';

const pos = (row: number) => ({ col: 5, row });
const scenario: Scenario = {
  id: 'line', name: 'Test', description: '', activeTeam: 'human',
  pieces: [{ id: 'a', name: 'Runner', team: 'human', position: pos(8), hasBall: true,
    ma: 2, st: 3, ag: 3, pa: 3, av: 9, skills: [] }],
};

it('scrubs, plays, compares and closes without editing either route', () => {
  vi.useFakeTimers();
  const initial = applyClick(makeScenarioState(scenario), pos(8));
  const state = applyClick(initial, pos(5));
  const run = startRun(state);
  const [current] = branchStrip(run);
  run.lines.alt = { ...run.lines[run.viewedId], id: 'alt', state: applyClick(initial, pos(7)) };
  const branches = [current, { ...current, isViewed: false, number: '2', label: 'Alternate', id: 'alt' }];
  const before = JSON.stringify(run);
  const ui = render(<ActionLogMenu log={state.actionLog} timeline={{ scenario, run, branches }} />);
  try {
    fireEvent.click(ui.getByRole('button', { name: /^Action log/ }));
    fireEvent.click(ui.getByText('Review timeline'));
    const slider = () => ui.getByRole('slider') as HTMLInputElement;
    expect(slider().value).toBe('3');
    expect(ui.getByLabelText('Step probability').textContent).toBe('Before 100.0%Step 83.3%After 83.3%');
    fireEvent.click(ui.getByText('Replay'));
    act(() => vi.advanceTimersByTime(600));
    expect(slider().value).toBe('1');
    fireEvent.click(ui.getByText('Pause'));
    fireEvent.click(ui.getByLabelText('Step 2 · Move'));
    expect(slider().value).toBe('2');
    fireEvent.focus(ui.getByText('2 · Alternate'));
    expect(ui.getByText(/Universe 2 · Runner/)).toBeTruthy();
    fireEvent.blur(ui.getByText('2 · Alternate'));
    expect(slider().value).toBe('2');
    fireEvent.click(ui.getByText('2 · Alternate'));
    expect(ui.getByText(/Universe 2 · Runner/)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(ui.queryByRole('dialog')).toBeNull();
    expect(JSON.stringify(run)).toBe(before);
  } finally {
    ui.unmount();
    vi.useRealTimers();
  }
});

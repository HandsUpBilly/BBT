import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RunOutcomeDialog } from './RunOutcomeDialog';

afterEach(cleanup);

describe('RunOutcomeDialog', () => {
  it('blocks a failed drive with restart and exit choices', () => {
    const onRestart = vi.fn();
    const onExit = vi.fn();
    render(<RunOutcomeDialog variant="failed" onRestart={onRestart} onExit={onExit} />);

    expect(screen.getByRole('alertdialog', { name: 'Drive failed' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restart Puzzle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit Puzzle' }));
    expect(onRestart).toHaveBeenCalledOnce();
    expect(onExit).toHaveBeenCalledOnce();
  });

  it('explains a scored branch and continues to unfinished universes', () => {
    const onContinue = vi.fn();
    render(
      <RunOutcomeDialog
        variant="unfinished-branches"
        remainingBranches={2}
        onContinue={onContinue}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Objective reached, but the run is not finished' })).toBeTruthy();
    expect(screen.getByText(/2 universes remain unresolved/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue Remaining Branches' }));
    expect(onContinue).toHaveBeenCalledOnce();
  });
});

describe('Stadium run results', () => {
  it('shows the real destination, last block face and a single focused action', () => {
    const onContinue = vi.fn();
    const next = {
      number: '1.2', label: 'Pushed',
      outcomes: [
        { faces: ['both-down' as const], favor: 'defender' as const, label: 'Down in place', blockLabel: 'First' },
        { faces: ['push' as const], favor: 'attacker' as const, label: 'Pushed', blockLabel: 'Second' },
      ],
    };
    render(<RunOutcomeDialog variant="unfinished-branches" remainingBranches={1}
      stadium={{ current: '1.1', next }} onContinue={onContinue} />);
    const dialog = screen.getByRole('dialog', { name: 'Universe 1.1 scored' });
    expect(screen.getByText(/One universe left/)).toBeTruthy();
    expect(screen.getByText('Pushed')).toBeTruthy();
    expect(dialog.querySelectorAll('.block-die-icon__art')).toHaveLength(1);
    expect(dialog.querySelector('.block-dice-graphic')?.getAttribute('data-favor')).toBe('attacker');
    const action = screen.getByRole('button', { name: 'Play universe 1.2' });
    expect(document.activeElement).toBe(action);
    fireEvent.click(action);
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it('distinguishes the last stalled universe from a failed drive', () => {
    const onConcede = vi.fn();
    render(<RunOutcomeDialog variant="failed-branch" remainingBranches={0}
      stadium={{ current: '2' }} onConcede={onConcede} />);
    expect(screen.getByRole('dialog', { name: 'Universe 2 stalled' })).toBeTruthy();
    expect(screen.queryByText(/Next outcome/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Give up and review run' }));
    expect(onConcede).toHaveBeenCalledOnce();
  });

  it('preserves both recovery choices and the reason the drive failed', () => {
    const onRestart = vi.fn();
    const onExit = vi.fn();
    render(<RunOutcomeDialog variant="failed" stadium={{}} objective="crowd-surf"
      onRestart={onRestart} onExit={onExit} />);
    expect(screen.getByRole('alertdialog', { name: 'Drive failed' })).toBeTruthy();
    expect(screen.getByText(/into the crowd/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restart puzzle' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exit puzzle' }));
    expect(onRestart).toHaveBeenCalledOnce();
    expect(onExit).toHaveBeenCalledOnce();
  });
});

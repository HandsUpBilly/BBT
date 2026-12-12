import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StadiumContext } from './stadium/context';
import { BlockSplitPanel } from './BlockSplitPanel';
import { blockBoardStates } from './blockBranching';

afterEach(cleanup);

// Attacker with Block vs a plain defender: three live states plus a dead face,
// same fixture used throughout branchRun.test.ts.
const resolution = blockBoardStates(['Block'], []);

describe('BlockSplitPanel', () => {
  it('draws the live and turnover probabilities in Stadium without changing the controls', () => {
    const onAccept = vi.fn();
    const onReject = vi.fn();
    const { container } = render(
      <StadiumContext.Provider value={{ motion: false, compare: false, localIds: [] }}>
        <BlockSplitPanel attackerName="Aldric" defenderName="Grukk"
          attackerStrength={3} attackerAssists={0} defenderStrength={3} defenderAssists={0}
          diceCount={1} picker="attacker" resolution={resolution}
          onAccept={onAccept} onReject={onReject} />
      </StadiumContext.Provider>,
    );
    const bars = Array.from(container.querySelectorAll<HTMLElement>('.block-split__chance > span'));
    expect(bars).toHaveLength(4);
    expect(bars.reduce((sum, bar) => sum + parseFloat(bar.style.width), 0)).toBeCloseTo(100);
    expect(parseFloat(bars[3].style.width)).toBeCloseTo(100 / 6);
    fireEvent.click(screen.getByRole('button', { name: 'Play outcomes' }));
    expect(onAccept).toHaveBeenCalledOnce();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onReject).toHaveBeenCalledOnce();
  });

  it('shows every live board state plus the turnover chance, no checkboxes', () => {
    render(
      <BlockSplitPanel
        attackerName="Aldric" defenderName="Grukk"
        attackerStrength={3} attackerAssists={0}
        defenderStrength={3} defenderAssists={0}
        diceCount={1} picker="attacker" resolution={resolution}
        onAccept={vi.fn()} onReject={vi.fn()}
      />,
    );

    expect(screen.getByText('Pushed + Down')).toBeTruthy();
    expect(screen.getByText('Down in place')).toBeTruthy();
    expect(screen.getByText('Pushed')).toBeTruthy();
    expect(screen.getByText('Turnover: drive ends here')).toBeTruthy();
    expect(screen.getByText('Attacker Down')).toBeTruthy();
    expect(screen.getByText('Possible outcomes')).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('rolls on accept and backs out on reject', () => {
    const onAccept = vi.fn();
    const onReject = vi.fn();
    render(
      <BlockSplitPanel
        attackerName="Aldric" defenderName="Grukk"
        attackerStrength={3} attackerAssists={0}
        defenderStrength={3} defenderAssists={0}
        diceCount={1} picker="attacker" resolution={resolution}
        onAccept={onAccept} onReject={onReject}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Progress' }));
    expect(onAccept).toHaveBeenCalledOnce();
    expect(onReject).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Cancel/ }));
    expect(onReject).toHaveBeenCalledOnce();
  });

  it('explains the effective Strength calculation and uphill/downhill dice', () => {
    const { rerender } = render(
      <BlockSplitPanel
        attackerName="Aldric" defenderName="Grukk"
        attackerStrength={3} attackerAssists={0}
        defenderStrength={4} defenderAssists={0}
        diceCount={2} picker="defender" resolution={resolution}
        onAccept={vi.fn()} onReject={vi.fn()}
      />,
    );
    expect(screen.getByText('ST 3 + 0 assists = 3')).toBeTruthy();
    expect(screen.getByText('ST 4 + 0 assists = 4')).toBeTruthy();
    const uphillLabel = screen.getByText('2 dice, uphill');
    expect(uphillLabel).toBeTruthy();
    expect(uphillLabel.classList.contains('block-split__dice-label--downhill')).toBe(false);
    expect(screen.queryByText(/pick/i)).toBeNull();

    rerender(
      <BlockSplitPanel
        attackerName="Aldric" defenderName="Grukk"
        attackerStrength={3} attackerAssists={1}
        defenderStrength={3} defenderAssists={0}
        diceCount={2} picker="attacker" resolution={resolution}
        onAccept={vi.fn()} onReject={vi.fn()}
      />,
    );
    expect(screen.getByText('ST 3 + 1 assist = 4')).toBeTruthy();
    const downhillLabel = screen.getByText('2 dice, downhill');
    expect(downhillLabel.classList.contains('block-split__dice-label--downhill')).toBe(true);
  });

  it('lists every die face that leads to turnover', () => {
    render(
      <BlockSplitPanel
        attackerName="Aldric" defenderName="Grukk"
        attackerStrength={3} attackerAssists={0}
        defenderStrength={3} defenderAssists={0}
        diceCount={1} picker="attacker" resolution={blockBoardStates([], [])}
        onAccept={vi.fn()} onReject={vi.fn()}
      />,
    );

    expect(screen.getByText('Attacker Down, Both Down')).toBeTruthy();
  });
});

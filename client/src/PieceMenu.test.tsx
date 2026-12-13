import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PieceMenu, DEFAULT_ACTIONS } from './PieceMenu';
import { humanBlocker } from './test/gameState';

afterEach(cleanup);

describe('PieceMenu', () => {
  it('shows every player stat alongside the action choices', () => {
    const piece = humanBlocker({ ma: 6, st: 3, ag: 2, pa: 4, av: 9 });
    render(
      <PieceMenu
        piece={piece}
        anchor={{ top: 10, left: 10, right: 110, bottom: 60 }}
        actions={DEFAULT_ACTIONS}
        onAction={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    const stats = screen.getByLabelText(`${piece.name} stats`);
    expect(within(stats).getByText('MA').parentElement?.textContent).toContain('6');
    expect(within(stats).getByText('ST').parentElement?.textContent).toContain('3');
    expect(within(stats).getByText('AG').parentElement?.textContent).toContain('4+');
    expect(within(stats).getByText('PA').parentElement?.textContent).toContain('4+');
    expect(within(stats).getByText('AV').parentElement?.textContent).toContain('10+');
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(6);
  });

  it('can emphasize a Tutorial action without disabling the other legal choices', () => {
    const piece = humanBlocker();
    render(
      <PieceMenu
        piece={piece}
        anchor={{ top: 10, left: 10, right: 110, bottom: 60 }}
        actions={DEFAULT_ACTIONS.map(action => ({ ...action, emphasized: action.key === 'pass' }))}
        onAction={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    for (const action of ['Move', 'Hand-off', 'Pass', 'Block', 'Blitz']) {
      expect((screen.getByRole('button', { name: action }) as HTMLButtonElement).disabled).toBe(false);
    }
    expect(screen.getByRole('button', { name: 'Pass' }).closest('button')?.classList)
      .toContain('piece-menu__item--emphasized');
  });

  it('marks actions disabled by the puzzle configuration with a lock', () => {
    render(
      <PieceMenu
        piece={humanBlocker()}
        anchor={{ top: 10, left: 10, right: 110, bottom: 60 }}
        actions={DEFAULT_ACTIONS.map(action => ({ ...action, disabled: action.key === 'pass', locked: action.key === 'pass' }))}
        onAction={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );

    expect((screen.getByRole('button', { name: 'Pass' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTitle('Not enabled for this puzzle').closest('button')?.textContent).toContain('Pass');
    expect(screen.queryAllByTitle('Not enabled for this puzzle')).toHaveLength(1);
  });

  it('stays open while the player interacts with a higher-priority dialog', () => {
    const onDismiss = vi.fn();
    render(
      <>
        <PieceMenu
          piece={humanBlocker()}
          anchor={{ top: 10, left: 10, right: 110, bottom: 60 }}
          actions={DEFAULT_ACTIONS}
          onAction={vi.fn()}
          onDismiss={onDismiss}
        />
        <div role="dialog" aria-label="Coach"><button>Try it</button></div>
      </>,
    );

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Try it' }));

    expect(onDismiss).not.toHaveBeenCalled();
  });
});

it('includes movement for a hand-off and lets the player switch actions directly', () => {
  const onAction = vi.fn();
  render(<PieceMenu piece={humanBlocker()} anchor={{ top: 10, left: 10, right: 110, bottom: 60 }} actions={DEFAULT_ACTIONS} onAction={onAction} onDismiss={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Hand-off' }));
  expect(screen.getByRole('button', { name: 'Move' }).getAttribute('aria-pressed')).toBe('false');
  expect(screen.getByRole('button', { name: 'Hand-off' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Start Hand-off' }));
  expect(onAction).toHaveBeenCalledWith('handoff', true);
  fireEvent.click(screen.getByRole('button', { name: 'Pass' }));
  expect(screen.getByRole('button', { name: 'Hand-off' }).getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Start Pass' }));
  expect(onAction).toHaveBeenLastCalledWith('pass', true);
});

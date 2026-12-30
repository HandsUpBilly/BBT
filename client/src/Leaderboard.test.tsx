import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeriesLeaderboard } from './SeriesLeaderboard';
import { Leaderboard } from './Leaderboard';
import type { LeaderboardEntry, Scenario } from './types';

const scenario: Scenario = {
  id: 'profile-test',
  name: 'Profile Test',
  description: 'Reach the end zone.',
  activeTeam: 'human',
  pieces: [],
};

afterEach(cleanup);

describe('Leaderboard public profiles', () => {
  it('labels the shared series ranking and keeps the same precision as the play', () => {
    const entry = { id: 'run-1', name: 'Coach', probability: .427, diceCount: 5.9999999, puzzles: [], date: '2026-12-30' };
    const onRowClick = vi.fn();
    render(<SeriesLeaderboard initialEntries={[entry]} onRowClick={onRowClick} onBack={vi.fn()} />);
    expect(screen.getByText(/Best average per player across all series/)).toBeTruthy();
    expect(screen.getByText('42.7%')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'View series by Coach' }));
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(entry);
  });

  it('renders the public avatar and country attached by the server', () => {
    const entry: LeaderboardEntry = {
      id: 'score-1',
      scenarioId: scenario.id,
      userId: 'google-user-1',
      name: 'Coach Billy',
      probability: 0.75,
      diceCount: 2,
      date: '2026-08-31T12:00:00.000Z',
      moves: [],
      profile: {
        userId: 'google-user-1',
        country: 'Wales',
        avatarVersion: '2026-08-31T12:00:00.000Z',
      },
    };

    const onRowClick = vi.fn();
    const { container } = render(
      <Leaderboard scenario={scenario} onBack={() => undefined} initialEntries={[entry]} onRowClick={onRowClick} />,
    );

    expect(screen.getByText('Wales')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'View play by Coach Billy' }));
    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(entry);
    expect(container.querySelector<HTMLImageElement>('.lb-table__avatar')?.src)
      .toContain('/api/avatar/google-user-1?v=2026-08-31T12%3A00%3A00.000Z');
  });
});

import { useCallback, useEffect, useState } from 'react';
import { fetchLeaderboard } from './api';
import { AttemptHistory } from './AttemptHistory';
import { RankingsTable } from './RankingsTable';
import type { LeaderboardEntry, Scenario } from './types';

import './Leaderboard.css';

interface Props {
  scenario: Scenario;
  onBack: () => void;
  highlightId?: string;
  initialEntries?: LeaderboardEntry[];
  onEntriesLoaded?: (entries: LeaderboardEntry[]) => void;
  onRowClick?: (entry: LeaderboardEntry) => void;
}

export function Leaderboard({ scenario, onBack, highlightId, initialEntries, onEntriesLoaded, onRowClick }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>(initialEntries ?? []);
  const [loading, setLoading] = useState(!initialEntries);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(scenario.id);
      setEntries(data);
      onEntriesLoaded?.(data);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError('Could not load rankings. ' + msg);
    } finally {
      setLoading(false);
    }
  }, [scenario.id, onEntriesLoaded]);

  useEffect(() => {
    if (initialEntries) return;
    const timeoutId = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [initialEntries, load]);

  return (
    <div className="leaderboard">
      <div className="leaderboard__header">
        <button className="lb-back-btn" onClick={onBack}>← Back</button>
        <div>
          <h2 className="leaderboard__title">{scenario.name}</h2>
          <p className="leaderboard__subtitle">Best score per player.{onRowClick && entries.length > 0 && ' Select a name to see the play.'}</p>
        </div>
        <button className="lb-reload-btn" onClick={load} disabled={loading} aria-label="Reload rankings" title="Reload">
          {loading ? '...' : '↻'}
        </button>
      </div>

      {loading && <div className="leaderboard__state" role="status">Loading rankings…</div>}
      {error   && <div role="alert" className="leaderboard__state leaderboard__state--error">{error}</div>}

      {!loading && !error && entries.length === 0 && (
        <div className="leaderboard__state">No scores recorded.</div>
      )}

      {!loading && !error && entries.length > 0 && (
        <RankingsTable entries={entries} highlightId={highlightId} onRowClick={onRowClick} />
      )}

      {/* The board is personal bests only, so it can't answer "am I getting
          better at this?" — that needs the runs a best replaced. It sits here
          rather than behind its own route because this screen is already
          "everything about my standing at this puzzle". */}
      <AttemptHistory key={scenario.id} scenarioId={scenario.id} />
    </div>
  );
}

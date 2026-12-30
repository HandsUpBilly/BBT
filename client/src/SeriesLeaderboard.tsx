import { useCallback, useEffect, useState } from 'react';
import { fetchSeriesLeaderboard } from './api';
import { RankingsTable } from './RankingsTable';
import type { SeriesLeaderboardEntry } from './types';

import './Leaderboard.css';

interface Props {
  onBack: () => void;
  highlightId?: string;
  initialEntries?: SeriesLeaderboardEntry[];
  onEntriesLoaded?: (entries: SeriesLeaderboardEntry[]) => void;
  onRowClick?: (entry: SeriesLeaderboardEntry) => void;
}

export function SeriesLeaderboard({ onBack, highlightId, initialEntries, onEntriesLoaded, onRowClick }: Props) {
  const [entries, setEntries] = useState<SeriesLeaderboardEntry[]>(initialEntries ?? []);
  const [loading, setLoading] = useState(!initialEntries);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSeriesLeaderboard();
      setEntries(data);
      onEntriesLoaded?.(data);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError('Could not load rankings. ' + msg);
    } finally {
      setLoading(false);
    }
  }, [onEntriesLoaded]);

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
          <h2 className="leaderboard__title">Series rankings</h2>
          <p className="leaderboard__subtitle">Best average per player across all series.{onRowClick && entries.length > 0 && ' Select a name to see the puzzles.'}</p>
        </div>
        <button className="lb-reload-btn" onClick={load} disabled={loading} aria-label="Reload rankings" title="Reload">
          {loading ? '...' : '↻'}
        </button>
      </div>

      {loading && <div className="leaderboard__state" role="status">Loading rankings…</div>}
      {error   && <div role="alert" className="leaderboard__state leaderboard__state--error">{error}</div>}

      {!loading && !error && entries.length === 0 && (
        <div className="leaderboard__state">No series runs recorded.</div>
      )}

      {!loading && !error && entries.length > 0 && (
        <RankingsTable series entries={entries} highlightId={highlightId} onRowClick={onRowClick} />
      )}
    </div>
  );
}

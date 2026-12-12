import { useCallback, useEffect, useState } from 'react';
import { fetchSeriesLeaderboard } from './api';
import { PlayerAvatar } from './PlayerAvatar';
import { playerAvatarUrl } from './playerProfile';
import type { SeriesLeaderboardEntry } from './types';

import './Leaderboard.css';

interface Props {
  onBack: () => void;
  highlightId?: string;
  initialEntries?: SeriesLeaderboardEntry[];
  onEntriesLoaded?: (entries: SeriesLeaderboardEntry[]) => void;
  onRowClick?: (entry: SeriesLeaderboardEntry) => void;
}

function pct(p: number) { return `${Math.round(p * 100)}%`; }
function dice(value: number) { return Number.isInteger(value) ? String(value) : value.toFixed(1); }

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
      setError(`Load failed: ${msg}`);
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
          <h2 className="leaderboard__title">Series Leaderboard</h2>
          <p className="leaderboard__subtitle">RANKING: Highest average success probability first.</p>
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
        <table className="lb-table">
          <thead>
            <tr>
              <th>#</th>
              <th></th>
              <th>Name</th>
              <th>Avg. Probability</th>
              <th>Dice rolls</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr
                key={e.id}
                className={[
                  e.id === highlightId ? 'lb-table__row--highlight' : '',
                  onRowClick ? 'lb-table__row--clickable' : '',
                ].filter(Boolean).join(' ')}
                onClick={() => onRowClick?.(e)}
              >
                <td className="lb-table__rank">
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
                </td>
                <td className="lb-table__avatar-cell">
                  <PlayerAvatar
                    name={e.name}
                    src={e.userId && e.profile?.avatarVersion
                      ? playerAvatarUrl(e.userId, e.profile.avatarVersion)
                      : undefined}
                    className="lb-table__avatar"
                    fallbackClassName="lb-table__avatar--fallback"
                  />
                </td>
                <td className="lb-table__name">
                  {onRowClick ? (
                    <button type="button" className="lb-table__open" aria-label={'View series by ' + e.name}
                      onClick={event => { event.stopPropagation(); onRowClick(e); }}>
                      {e.name}
                    </button>
                  ) : <span>{e.name}</span>}
                  {e.profile?.country && <span className="lb-table__country">{e.profile.country}</span>}
                </td>
                <td className="lb-table__prob">{pct(e.probability)}</td>
                <td className="lb-table__dice">{dice(e.diceCount)}</td>
                <td className="lb-table__date">{new Date(e.date).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

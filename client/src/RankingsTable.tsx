import { PlayerAvatar } from './PlayerAvatar';
import { playerAvatarUrl } from './playerProfile';
import type { LeaderboardEntry, SeriesLeaderboardEntry } from './types';
import { rankPercentage } from './rankPercentage';

interface Props<T> {
  entries: T[];
  series?: boolean;
  highlightId?: string;
  onRowClick?: (entry: T) => void;
}

// A split run can have a fractional expected dice count. Round for display only.
export function RankingsTable<T extends LeaderboardEntry | SeriesLeaderboardEntry>({ entries, series, highlightId, onRowClick }: Props<T>) {
  return (
    <table className="lb-table" aria-label={series ? 'Series rankings' : 'Puzzle rankings'}>
      <thead>
        <tr>
          <th>#</th>
          <th aria-label="Avatar"></th>
          <th>Name</th>
          <th>{series ? 'Average chance' : 'Success chance'}</th>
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
                <button type="button" className="lb-table__open" aria-label={(series ? 'View series by ' : 'View play by ') + e.name}
                  onClick={event => { event.stopPropagation(); onRowClick(e); }}>
                  {e.name}<span className="lb-table__arrow" aria-hidden="true">›</span>
                </button>
              ) : <span>{e.name}</span>}
              {e.profile?.country && <span className="lb-table__country">{e.profile.country}</span>}
            </td>
            <td className="lb-table__prob">{rankPercentage(e.probability)}</td>
            <td className="lb-table__dice">{Number(e.diceCount.toFixed(1))}</td>
            <td className="lb-table__date">{new Date(e.date).toLocaleDateString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

import { rankPercentage as pct } from './rankPercentage';
import type { SeriesLeaderboardEntry } from './types';
import './ScoreSummary.css';

interface Props {
  entry: SeriesLeaderboardEntry;
  onBack: () => void;
}

function dice(value: number) { return String(Number(value.toFixed(1))); }

export function SeriesScoreSummary({ entry, onBack }: Props) {
  const puzzles = entry.puzzles ?? [];

  return (
    <div className="score-summary">
      <div className="score-summary__header">
        <button className="lb-back-btn" onClick={onBack}>← Back</button>
        <div>
          <h2 className="score-summary__name">{entry.name}</h2>
          <p className="score-summary__meta">
            Series rankings · {new Date(entry.date).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="score-summary__score"><strong>Average chance {pct(entry.probability)}</strong></div>
      {puzzles.length === 0 ? (
        <p className="score-summary__empty">No puzzle data available for this run.</p>
      ) : (
        <div className="score-summary__moves score-summary__moves--series">
          <div className="score-summary__moves-header">
            <span>Puzzle</span>
            <span>Dice rolls</span>
            <span className="score-summary__col-right">Chance</span>
          </div>
          {puzzles.map((p, i) => (
            <div key={i} className="score-summary__move-row">
              <span className="score-summary__move-name">{p.scenarioName}</span>
              <span className="score-summary__move-action">{dice(p.diceCount)} roll{p.diceCount === 1 ? '' : 's'}</span>
              <span className="score-summary__move-prob">{pct(p.probability)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

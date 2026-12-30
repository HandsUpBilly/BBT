import { rankPercentage as pct } from './rankPercentage';
import type { LeaderboardEntry } from './types';
import { PlayDiagram } from './PlayDiagram';
import type { PitchOrientation } from './Pitch';
import type { Scenario } from './types';
import './ScoreSummary.css';

interface Props {
  entry: LeaderboardEntry;
  scenario: Scenario;
  onBack: () => void;
  orientation?: PitchOrientation;
}

const BAND_LABEL: Record<string, string> = {
  quick: 'Quick', short: 'Short', long: 'Long', bomb: 'Bomb',
};
const FACE_LABEL: Record<string, string> = {
  'attacker-down': 'Attacker Down',
  'both-down': 'Both Down',
  'push': 'Push Back',
  'defender-stumbles': 'Defender Stumbles',
  'defender-down': 'Defender Down',
};

function colLabel(col: number) { return String.fromCharCode(65 + col); }
function posLabel(p: { col: number; row: number }) { return `${colLabel(p.col)}${p.row + 1}`; }
function actionLabel(m: LeaderboardEntry['moves'][number]): string {
  if (m.foul) return 'Foul · Injury';
  if (m.resolvedFace !== undefined) return `${m.isBlitz ? 'Blitz' : 'Block'} → ${FACE_LABEL[m.resolvedFace]}`;
  if (m.passTarget !== undefined && m.rangeBand)
    return `${BAND_LABEL[m.rangeBand]} Pass ${m.passTarget}+`;
  if (m.catchTarget !== undefined && m.passTarget === undefined && m.receiverName === undefined)
    return `Catch ${m.catchTarget}+`;   // pass-catch
  if (m.catchTarget !== undefined) return `Hand-off ${m.catchTarget}+`;
  const pickupSuffix = m.pickupTarget ? `, Pickup ${m.pickupTarget}+` : '';
  const rerollSuffix = m.dodgeSkillReroll ? ' (skill reroll)' : '';
  if (m.isGfi && m.dodgeTarget !== null) return `Rush 2+, Dodge ${m.dodgeTarget}+${rerollSuffix}${pickupSuffix}`;
  if (m.isGfi) return `Rush 2+${pickupSuffix}`;
  if (m.dodgeTarget !== null) return `Dodge ${m.dodgeTarget}+${rerollSuffix}${pickupSuffix}`;
  return `Pickup ${m.pickupTarget}+`;
}
function playerName(m: LeaderboardEntry['moves'][number]): string {
  if (m.resolvedFace !== undefined && m.receiverName) return `${m.pieceName} ⚔ ${m.receiverName}`;
  if (m.receiverName) return `${m.pieceName} → ${m.receiverName}`;
  return m.pieceName;
}
function playerRole(m: LeaderboardEntry['moves'][number]): string {
  const role = m.pieceRole;
  return role.charAt(0).toUpperCase() + role.slice(1);
}


export function ScoreSummary({ entry, scenario, onBack, orientation }: Props) {
  const moves = entry.moves ?? [];
  // A ranked run can cover several universes, but its saved moves show one route.
  const routeChance = moves.at(-1)?.cumulativeProb;
  const showRouteChance = routeChance !== undefined && pct(routeChance) !== pct(entry.probability);

  return (
    <div className="score-summary">
      <div className="score-summary__header">
        <button className="lb-back-btn" onClick={onBack}>← Back</button>
        <div>
          <h2 className="score-summary__name">{entry.name}</h2>
          <p className="score-summary__meta">
            {scenario.name} · {new Date(entry.date).toLocaleDateString()}
          </p>
        </div>
      </div>

      <div className="score-summary__score">
        <strong>Ranked score {pct(entry.probability)}</strong>
        {showRouteChance && <span>Displayed route {pct(routeChance)}. The ranked score includes all outcomes.</span>}
      </div>

      {entry.playLog !== undefined ? (
        <PlayDiagram scenario={scenario} actionLog={entry.playLog} orientation={orientation} />
      ) : (
        <p className="score-summary__diagram-unavailable">
          Play diagram unavailable for scores submitted before this feature.
        </p>
      )}

      {moves.length === 0 ? (
        <p className="score-summary__empty">{entry.diceCount === 0 ? 'No rolls required.' : 'No moves recorded for this play.'}</p>
      ) : (
        <div className="score-summary__moves">
          <div className="score-summary__moves-header">
            <span>Player</span>
            <span>Type</span>
            <span>Move</span>
            <span>Action</span>
            <span className="score-summary__col-right">Chance</span>
          </div>
          {moves.map((m, i) => (
            <div key={i} className="score-summary__move-row">
              <span className="score-summary__move-name">{playerName(m)}</span>
              <span className="score-summary__move-role">{playerRole(m)}</span>
              <span className="score-summary__move-pos">{posLabel(m.from)} → {posLabel(m.to)}</span>
              <span className="score-summary__move-action">{actionLabel(m)}</span>
              <span className="score-summary__move-prob">{pct(m.actionProb)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

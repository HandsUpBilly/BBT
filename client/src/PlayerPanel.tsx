import { useContext } from 'react';
import { ArenaContext } from './arena/context';
import { Studio } from './arena/Studio';
import type { PlayerPiece, Team } from './types';
import { playerPortraitFor } from './playerPortraits';
import { teamIconSource } from './teamPresentation';
import { agilityTarget, armourTarget, targetLabel } from './playerStats';
import './PlayerPanel.css';

interface Props {
  piece: PlayerPiece | null;
  side: 'left' | 'right';
  /**
   * Which half of a two-player action this card is, when two are stacked.
   * Omitted for the ordinary single card — one card needs no label saying it
   * is the one card.
   */
  role?: 'acting' | 'target';
}

type StatKey = 'ma' | 'st' | 'ag' | 'pa' | 'av';

const STAT_ICONS: Record<Team, Record<StatKey, string>> = {
  human: {
    ma: '/stat-icons/human-ma.webp',
    st: '/stat-icons/human-st.webp',
    ag: '/stat-icons/human-ag.webp',
    pa: '/stat-icons/human-pa.webp',
    av: '/stat-icons/human-av.webp',
  },
  orc: {
    ma: '/stat-icons/orc-ma.webp',
    st: '/stat-icons/orc-st.webp',
    ag: '/stat-icons/orc-ag.webp',
    pa: '/stat-icons/orc-pa.webp',
    av: '/stat-icons/orc-av.webp',
  },
  'black-orc': {
    ma: '/stat-icons/orc-ma.webp',
    st: '/stat-icons/orc-st.webp',
    ag: '/stat-icons/orc-ag.webp',
    pa: '/stat-icons/orc-pa.webp',
    av: '/stat-icons/orc-av.webp',
  },
  'imperial-nobility': {
    ma: '/stat-icons/human-ma.webp',
    st: '/stat-icons/human-st.webp',
    ag: '/stat-icons/human-ag.webp',
    pa: '/stat-icons/human-pa.webp',
    av: '/stat-icons/human-av.webp',
  },
};

interface StatProps {
  team: Team;
  stat: StatKey;
  label: string;
  value: string | number;
}

function StatBadge({ team, stat, label, value }: StatProps) {
  const icon = STAT_ICONS[team][stat];
  return (
    <div className="panel__stat">
      <img className="panel__stat-icon" src={icon} alt="" draggable={false} />
      <span className="panel__stat-value">{value}</span>
      <span className="panel__stat-label">{label}</span>
    </div>
  );
}

export function PlayerPanel({ piece, side, role }: Props) {
  const arena = useContext(ArenaContext);
  if (!piece) {
    return <div className={`panel panel--${side} panel--empty`} />;
  }

  const portraitSrc = playerPortraitFor(piece.team, piece.role);
  const portraitClass = portraitSrc.includes('-gritty.')
    ? 'panel__portrait'
    : 'panel__portrait panel__portrait--legacy';

  return (
    <div
      className={[
        'panel',
        `panel--${side}`,
        `panel--${piece.team}`,
        role ? `panel--${role}` : '',
      ].filter(Boolean).join(' ')}
    >
      {role && (
        <div className={`panel__role-tag panel__role-tag--${role}`}>
          {role === 'acting' ? 'Acting' : 'Target'}
        </div>
      )}

      {/* Portrait */}
      {arena && !role ? <Studio key={piece.id} piece={piece} /> : (
      <div className="panel__portrait-wrap">
        <img
          className={portraitClass}
          src={portraitSrc}
          alt={piece.name}
          draggable={false}
        />
        {piece.hasBall && (
          <img className="panel__ball-badge" src="/human-token-hh.png" alt="ball" draggable={false} />
        )}
        {piece.activated && (
          <div className="panel__activated-overlay">✓</div>
        )}
      </div>

      )}

      {/* Name + role */}
      <div className="panel__name">{piece.name}</div>
      <div className="panel__role">{piece.role ?? 'Lineman'}</div>

      {/* Stats */}
      <div className="panel__stats">
        <StatBadge team={piece.team} stat="ma" label="MA" value={piece.ma} />
        <StatBadge team={piece.team} stat="st" label="ST" value={piece.st} />
        <StatBadge team={piece.team} stat="ag" label="AG" value={targetLabel(agilityTarget(piece.ag))} />
        <StatBadge team={piece.team} stat="pa" label="PA" value={targetLabel(piece.pa)} />
        <StatBadge team={piece.team} stat="av" label="AV" value={targetLabel(armourTarget(piece.av))} />
      </div>

      {/* Skills */}
      {piece.skills.length > 0 && (
        <div className="panel__skills">
          {piece.skills.map(s => (
            <span key={s} className="panel__skill">{s}</span>
          ))}
        </div>
      )}

      {/* Crest watermark */}
      <img
        className="panel__crest"
        src={teamIconSource(piece.team)}
        alt="crest"
        draggable={false}
      />
    </div>
  );
}

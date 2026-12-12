import { useId } from 'react';
import type { Scenario, SeriesDefinition } from '../types';
import { teamPluralLabel } from '../teamPresentation';

interface HeroProps {
  series: SeriesDefinition[];
  onStart: (item: SeriesDefinition) => void;
  onHelp: () => void;
}

export function StadiumHero({ series, onStart, onHelp }: HeroProps) {
  const tutorial = series.find(item =>
    item.label?.trim().toLowerCase() === 'tutorial' && item.scenarioIds.length && item.published !== false,
  );
  return (
    <section className="stadium-hero">
      <div className="stadium-hero__copy">
        <p className="stadium-kicker">One-turn football puzzles</p>
        <h1>The last <em>drive</em></h1>
        <p className="stadium-intro">Every roll costs you odds. Find the safest sequence of moves to finish the job in one turn.</p>
        <div className="stadium-hero__actions">
          {tutorial && (
            <button type="button" className="btn btn--primary" onClick={() => onStart(tutorial)}>
              Start tutorial
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M2 9h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          )}
          <button type="button" className="btn btn--secondary" onClick={onHelp}>How to play</button>
        </div>
      </div>
    </section>
  );
}

// The miniature uses the same landscape projection as Pitch. Source it from
// the visible runtime list so edits, including removals, reach the cards.
export function Formation({ scenario, count }: { scenario?: Scenario; count?: number }) {
  const grid = useId();
  const ball = scenario?.ballPosition ?? scenario?.pieces.find(p => p.hasBall)?.position;
  return (
    <div className="formation">
      {scenario && (
        <svg viewBox="-4 -4 268 158" role="img"
          aria-label={scenario.name + ' starting formation. ' + teamPluralLabel(scenario.activeTeam) + ' to play.'}>
          <defs>
            <pattern id={grid} width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M10 0H0V10" fill="none" stroke="#d5f5e9" strokeOpacity=".24" />
            </pattern>
          </defs>
          <rect width="260" height="150" fill="#1c5347" />
          <path d="M0 0h10v150H0zM250 0h10v150h-10z" fill="#dbe8c4" opacity=".18" />
          <rect width="260" height="150" fill={'url(#' + grid + ')'} stroke="#91bba6" />
          <path d="M130 0v150M0 40h260M0 110h260" stroke="#aec9b6" strokeDasharray="4 3" opacity=".8" />
          <circle cx="130" cy="75" r="23" stroke="#aec9b6" opacity=".45" fill="none" />
          {scenario.pieces.map(piece => (
            <circle key={piece.id} cx={5 + piece.position.row * 10} cy={5 + piece.position.col * 10}
              r="4.3" fill={'var(--team-' + piece.team + ')'} stroke="#fff4dc" strokeWidth="1.2"
              opacity={piece.down ? 0.5 : 1} />
          ))}
          {ball && <circle cx={5 + ball.row * 10} cy={5 + ball.col * 10} r="6.4" fill="none" stroke="#ffbd4d" strokeWidth="2.3" />}
        </svg>
      )}
      {count !== undefined && <span>{count} {count === 1 ? 'puzzle' : 'puzzles'}</span>}
    </div>
  );
}

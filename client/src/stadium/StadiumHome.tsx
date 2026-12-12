import { useId, useRef, useState } from 'react';
import type { Scenario, SeriesDefinition } from '../types';
import { puzzleObjectiveText } from '../objectiveCopy';
import { teamPluralLabel } from '../teamPresentation';
import art from './stadium.png';

// Only mount the image in Stadium. Netlify can negotiate compressed formats
// and widths. Local/static builds and failed transformations use the original.
export function StadiumArt() {
  const sources = typeof __BBT_IMAGE_CDN__ !== 'undefined' && __BBT_IMAGE_CDN__
    ? [720, 1080, 1440, 1984].map(width =>
      '/.netlify/images?url=' + encodeURIComponent(art) + '&w=' + width + '&q=84 ' + width + 'w',
    ).join(', ') : undefined;
  return (
    <img className="stadium-art" alt="" src={art} srcSet={sources}
      sizes={sources ? '(max-width: 760px) 135vw, 100vw' : undefined}
      fetchPriority="high" draggable={false}
      onError={event => {
        if (event.currentTarget.hasAttribute('srcset')) event.currentTarget.removeAttribute('srcset');
      }} />
  );
}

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
      <StadiumArt />
      <div className="stadium-hero__copy">
        <p className="stadium-kicker">One-turn football puzzles</p>
        <h1>The last <em>drive</em></h1>
        <p className="stadium-intro">One turn left. Can you find the route with the best odds?</p>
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
function FormationMap({ scenario }: { scenario: Scenario }) {
  const grid = useId();
  const ball = scenario.ballPosition ?? scenario.pieces.find(p => p.hasBall)?.position;
  return (
    <svg viewBox="-4 -4 268 158" role="img"
      aria-label={scenario.name + ' starting formation. ' + teamPluralLabel(scenario.activeTeam) + ' to play.'}>
      <defs>
        <pattern id={grid} width="20" height="20" patternUnits="userSpaceOnUse">
          <rect width="20" height="20" fill="#205843" />
          <path d="M0 0h10v10H0zM10 10h10v10H10z" fill="#2a674e" />
          <path d="M0 0H20V20H0ZM10 0v20M0 10h20" stroke="#fff" opacity=".14" strokeWidth=".65" fill="none" />
        </pattern>
        <linearGradient id={grid + '-light'} x2="1" y2="1">
          <stop stopColor="#b6f3ff" stopOpacity=".26" />
          <stop offset=".45" stopColor="#021c16" stopOpacity=".24" />
          <stop offset="1" stopColor="#ffd999" stopOpacity=".21" />
        </linearGradient>
      </defs>
      <rect width="260" height="150" fill={'url(#' + grid + ')'} />
      <path d="M0 0h10v150H0zM250 0h10v150h-10z" fill="#081d21" opacity=".6" />
      <rect width="260" height="150" fill={'url(#' + grid + '-light)'} stroke="#e3cd97" strokeWidth="1.5" />
      <g fill="none" stroke="#fff9dc" opacity=".55">
        <path d="M10 0v150M130 0v150M250 0v150" />
        <path d="M10 40h240M10 110h240" strokeDasharray="4 3" />
        <circle cx="130" cy="75" r="23" />
      </g>
      {scenario.pieces.map(({ id, position, team, down }) => (
        <g key={id} transform={'translate(' + (5 + position.row * 10) + ' ' + (5 + position.col * 10) + ')'}>
          <circle cy="1" r="4.8" fill="#061a16" />
          {team === scenario.activeTeam
            ? <circle r="4.1" fill={'var(--team-' + team + ')'} stroke="#fff4dc" strokeWidth="1.1" />
            : <rect x="-4" y="-4" width="8" height="8" rx=".9" fill={'var(--team-' + team + ')'} stroke="#172018" strokeWidth="1.1" />}
          {down && <path d="M-2.6 0h5.2" stroke="white" strokeWidth="1.5" />}
        </g>
      ))}
      {ball && <g transform={'translate(' + (5 + ball.row * 10) + ' ' + (5 + ball.col * 10) + ')'}>
        <circle r="5.7" fill="none" stroke="#372416" strokeWidth="3.1" />
        <circle r="5.7" fill="none" stroke="#ffcb58" strokeWidth="2" />
        <ellipse rx="1.5" ry="2.7" stroke="#352001" strokeWidth=".7" fill="#ffcb58" transform="rotate(35)" />
      </g>}
    </svg>
  );
}

interface FormationProps {
  scenario?: Scenario;
  count?: number;
  onPlay?: () => void;
}

export function Formation({ scenario, count, onPlay }: FormationProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [expanded, setExpanded] = useState(false);
  const carrier = scenario?.pieces.find(piece => piece.hasBall);
  return (
    <>
      <div className="formation">
        {scenario && <>
          <FormationMap scenario={scenario} />
          <button type="button" className="formation__inspect" aria-haspopup="dialog"
            aria-label={'Inspect formation for ' + scenario.name}
            onClick={() => {
              setExpanded(true);
              dialog.current?.showModal();
            }}>
            <span aria-hidden="true" />
          </button>
        </>}
        {count !== undefined && <span className="formation__count">{count} {count === 1 ? 'puzzle' : 'puzzles'}</span>}
      </div>
      {scenario && (
        <dialog className="formation-detail" ref={dialog} aria-labelledby={title} onClose={() => setExpanded(false)}
          onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
          <div className="formation-detail__body">
            <header>
              <div>
                <p className="stadium-kicker">{count ? 'Opening puzzle' : 'Starting formation'}</p>
                <h2 id={title}>{scenario.name}</h2>
              </div>
              <button type="button" className="btn btn--secondary" onClick={() => dialog.current?.close()}>Close</button>
            </header>
            {expanded && <FormationMap scenario={scenario} />}
            <div className="formation-detail__key">
              {[...new Set([scenario.activeTeam, ...scenario.pieces.map(piece => piece.team)])].map(team => (
                <span key={team}>
                  <i className={scenario.activeTeam === team ? undefined : 'formation-detail__opponent'}
                    style={{ backgroundColor: 'var(--team-' + team + ')' }} />
                  {teamPluralLabel(team)}{scenario.activeTeam === team && ' to play'}
                </span>
              ))}
              {(scenario.ballPosition || carrier) && <span><i className="formation-detail__ball" />
                {scenario.ballPosition ? 'Loose ball' : 'Ball with ' + carrier?.name}</span>}
              {scenario.pieces.some(piece => piece.down) && <span><i className="formation-detail__down" />Prone</span>}
            </div>
            <footer>
              <strong>{puzzleObjectiveText(scenario.objective)}</strong>
              {onPlay && <button className="btn btn--primary" onClick={() => {
                dialog.current?.close();
                onPlay();
              }}>Play puzzle</button>}
            </footer>
          </div>
        </dialog>
      )}
    </>
  );
}

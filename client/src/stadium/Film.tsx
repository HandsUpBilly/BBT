import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ActionLogEntry, Position, Scenario } from '../types';
import type { StadiumSession } from './context';
import { PlayDiagram } from '../PlayDiagram';
import { playerPortraitFor } from '../playerPortraits';
import type { PitchOrientation } from '../Pitch';
import { benchmarks, onPitch, storyboard } from './storyboard';

interface Props {
  session: StadiumSession;
  orientation?: PitchOrientation;
  scenario: Scenario;
  log: ActionLogEntry[];
  describe: (e: ActionLogEntry) => string;
}

const pct = (n: number) => (n * 100).toFixed(1) + '%';
const x = (p: Position) => (p.row+.5)*100/26;
const y = (p: Position) => (p.col+.5)*100/15;
const place = (p: Position) => ({ left: x(p)+'%', top: y(p)+'%' });
const focus = (n: number) => Math.min(95, Math.max(5, n));
const routine = (e: ActionLogEntry) => e.kind === 'move' && !e.isGfi && e.dodgeTarget === null && !e.pickupTarget;

// Replaying a submitted score must never alter either its ledger or the board.
// The comparison uses only the public route recorded with a ranked score.
export function Film({ session, scenario, log, describe, orientation }: Props) {
  const frames = useMemo(() => storyboard(scenario, log), [scenario,log]);
  const { leader, personal } = benchmarks(session.rankings ?? [], session.localIds, session.userId);
  const [tab, setTab] = useState<'film'|'routes'|'compare'>('routes');
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [follow, setFollow] = useState(true);
  const [fast, setFast] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const n = Math.min(step,log.length);
  // Frame 1 is the overview. Each subsequent frame points to one action.
  const frame = n + 1;
  const totalFrames = log.length + 1;
  const entry = log[n-1];
  const complete = n === log.length;
  const current = frames?.[n];
  const probability = log.at(-1)?.cumulativeProb ?? 1;
  const delay = (entry && routine(entry) ? 415 : 890) / (fast ? 2 : 1);
  const tracking = session.motion && follow && running && entry && current;
  const point = entry?.to ?? current?.ball;
  const angle = tracking && point ? 'translate(' + (50-focus(x(point)))*.68 + '%, '+
    (50-focus(y(point)))*.68 + '%) scale(1.68)' : 'none';
  const canCompare = session.compare && !!leader;
  const best = canCompare && personal && probability > personal.probability + 1e-9;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (complete) setRunning(false);
      else setStep(n+1);
    }, complete ? 920 : delay);
    return () => window.clearTimeout(timer);
  }, [running, complete, n, delay]);

  useLayoutEffect(() => {
    if (!session.motion || !running || !entry || !field.current
      || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const duration = Math.min(520, delay * .92);
    const ball = field.current.querySelector<HTMLElement>('.film-ball');
    const flight = entry.kind === 'pass' && ball?.animate ? ball.animate([
      { ...place(entry.from), scale: '1' },
      { left: (x(entry.from)+x(entry.to))/2+'%', top: Math.max(2,(y(entry.from)+y(entry.to))/2-14)+'%', scale: '1.6' },
      { ...place(entry.to), scale: '1' },
    ],{ duration, easing: 'ease-in-out' }) : null;
    return () => flight?.cancel();
  }, [session.motion,running,entry,delay]);

  const seek = (step: number) => { setRunning(false); setStep(step); };
  const show = (next: typeof tab) => { setRunning(false); setTab(next); };
  const mode = frames ? tab : tab === 'film' ? 'routes' : tab;
  return (
    <section className="stadium-film" aria-label="Review your play">
      <header className="stadium-film__header">
        <strong>{best ? 'New personal best' : session.compare ? 'Your score' : 'This line'} · {pct(probability)}</strong>
        <div role="group" aria-label="Replay mode">
          <button type="button" aria-pressed={mode === 'routes'} onClick={() => show('routes')}>Routes</button>
          {frames && <button type="button" aria-pressed={mode === 'film'} onClick={() => show('film')}>Pitch</button>}
          {canCompare && <button type="button" aria-pressed={mode === 'compare'} onClick={() => show('compare')}>Compare</button>}
        </div>
      </header>
      {mode === 'compare' && leader ? (
        <div className="stadium-comparison">
          <PlayDiagram scenario={scenario} orientation={orientation} actionLog={log} caption={'Your route · '+pct(probability)} />
          {leader.playLog?.length
            ? <PlayDiagram scenario={scenario} orientation={orientation} actionLog={leader.playLog}
                caption={'Top route · '+leader.name+' · '+pct(leader.probability)} />
            : <p>Top score · {leader.name} · {pct(leader.probability)}. No route was saved with this score.</p>}
          {personal && <p>Your previous best · {pct(personal.probability)}</p>}
        </div>
      ) : (
        <>
          {mode === 'film' && current ? (
            <div className="stadium-film__screen" data-running={running}>
              <div className="stadium-film__pitch" ref={field}
                style={{ transform:angle, transitionDuration: Math.min(480,delay)+'ms' }} aria-hidden="true">
                {current.players.map(p => (
                  <div key={p.id} className={'film-player'+(p.id === current.actor ? ' film-player--active' : '')}
                    style={{ ...place(p.position), opacity: onPitch(p.position) ? 1 : 0,
                      transitionDuration: Math.min(400,delay*.92)+'ms' }}>
                    <img src={playerPortraitFor(p.team, p.role)} alt="" draggable={false}
                      data-team={p.team} data-down={p.down} />
                  </div>
                ))}
                {current.ball && onPitch(current.ball) && <i className="film-ball" style={place(current.ball)} />}
              </div>
            </div>
          ) : <PlayDiagram scenario={scenario} orientation={orientation} actionLog={log}
              activePosition={entry?.to} caption={entry ? 'Gold ring marks the current action' : 'Starting formation and complete route'} />}
          <div className="stadium-film__controls">
            <button type="button" onClick={() => {
              if (complete && !running) setStep(0);
              setRunning(!running);
            }}>{running ? 'Pause' : n === 0 || complete ? 'Replay' : 'Play'}</button>
            <input type="range" aria-label="Replay step" min={1} max={totalFrames} value={frame}
              aria-valuetext={'Frame '+frame+' of '+totalFrames}
              onChange={event => seek(event.currentTarget.valueAsNumber - 1)} />
            <output>{frame} / {totalFrames}</output>
            <button type="button" aria-label="Double playback speed" aria-pressed={fast} onClick={() => setFast(!fast)}>{fast ? '2×' : '1×'}</button>
            {mode === 'film' && session.motion && <button type="button" className="film-follow"
              aria-pressed={follow} onClick={() => setFollow(!follow)}>Follow</button>}
          </div>
          <p>{entry ? entry.pieceName+' · '+(routine(entry) ? 'Move' : describe(entry))+' · '+pct(entry.cumulativeProb) : mode === 'routes' ? 'Press Replay or drag the slider to follow the play.' : 'Starting formation'}</p>
        </>
      )}
    </section>
  );
}

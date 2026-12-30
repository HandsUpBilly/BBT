import { ReplayDice } from './ReplayDice';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BranchRun, BranchStripEntry } from './branchRun';
import { neighbours, rangeModifier } from './bfs';
import { onPitch, storyboard } from './stadium/storyboard';
import type { ActionLogEntry, Position, Scenario } from './types';
import './ActionTimeline.css';

export interface TimelineSource {
  scenario: Scenario;
  run: BranchRun;
  branches: BranchStripEntry[];
}

const x = (p: Position) => p.row + .5;
const y = (p: Position) => p.col + .5;
const pct = (prob: number) => (100 * prob).toFixed(1) + '%';
function describe(e: ActionLogEntry) {
  switch (e.kind) {
    case 'move': return [
      e.isGfi && 'Rush 2+',
      e.dodgeTarget && 'Dodge ' + e.dodgeTarget + '+' + (e.dodgeSkillReroll ? ' (skill reroll)' : ''),
      e.pickupTarget && 'Pickup ' + e.pickupTarget + '+',
    ].filter(Boolean).join(' · ') || 'Move';
    case 'block': return (e.isBlitz ? 'Blitz' : 'Block') + ' · ' + e.resolvedFace.replaceAll('-', ' ');
    case 'pass': return 'Pass ' + e.passTarget + '+';
    case 'pass-catch': return 'Catch ' + e.catchTarget + '+';
    case 'handoff': return 'Hand-off ' + e.catchTarget + '+';
    case 'foul': return 'Foul';
  }
}

export function ActionTimeline({ scenario, run, branches }: TimelineSource) {
  const [other, setOther] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [fast, setFast] = useState(false);
  const [index, setIndex] = useState<number | null>(null);
  const live = run.lines[run.viewedId].state.actionLog;
  const id = hover ?? other ?? run.viewedId;
  const log = run.lines[id]?.state.actionLog ?? live;
  const frames = useMemo(() => storyboard(scenario, log), [scenario, log]);
  const baseline = useMemo(() => storyboard(scenario, live)?.at(-1), [scenario, live]);
  const comparing = id !== run.viewedId;
  const step = comparing ? log.length : Math.min(index ?? log.length, log.length);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rail.current;
    const active = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !active) return;
    const offset = active.getBoundingClientRect().left - row.getBoundingClientRect().left;
    if (offset < 0 || offset + active.offsetWidth > row.clientWidth) {
      row.scrollLeft += offset - (row.clientWidth - active.offsetWidth) / 2;
    }
  }, [step, comparing]);
  const entry = log[step - 1];
  const frame = frames?.[step];
  const before = frames?.[step - 1];
  const penalties: string[] = [];
  if (entry && before) {
    const square = entry.kind === 'pass' ? entry.from : entry.to;
    const nearby = neighbours(square);
    const zones = before.players.filter(p => !p.down && onPitch(p.position) && p.team !== scenario.activeTeam
      && nearby.some(pos => pos.col === p.position.col && pos.row === p.position.row)).length;
    if (entry.kind === 'pass') penalties.push(entry.rangeBand + ' range +' + rangeModifier(entry.rangeBand));
    if (entry.kind === 'pass-catch' || entry.kind === 'handoff') penalties.push('Catch bonus −1');
    if (zones && (entry.kind === 'pass' || entry.kind === 'pass-catch' || entry.kind === 'handoff'
      || (entry.kind === 'move' && (entry.dodgeTarget || entry.pickupTarget)))) {
      penalties.push('Marking +' + zones);
    }
    if (entry.kind === 'foul') {
      penalties.push('Assists ' + entry.offensiveAssists + ' vs ' + entry.defensiveAssists);
      if (entry.dirtyPlayer) penalties.push('Dirty Player');
      if (entry.sneakyGit) penalties.push('Sneaky Git');
    }
  }
  const beforeStep = log[step - 2]?.cumulativeProb ?? 1;
  const seek = (n: number) => { setPlaying(false); setIndex(n); };
  useEffect(() => {
    if (!playing || comparing || step >= log.length) return;
    const timer = window.setTimeout(() => {
      setIndex(step + 1);
      if (step + 1 === log.length) setPlaying(false);
    }, (entry && entry.actionProb < 1 ? 1100 : 580) / (fast ? 2 : 1));
    return () => window.clearTimeout(timer);
  }, [playing, comparing, step, log, fast, entry]);
  if (!frame) return <p>Pitch preview unavailable for this line.</p>;
  const changes = frame.players.filter(p => {
    const before = baseline?.players.find(q => q.id === p.id);
    return !before || x(before.position) !== x(p.position) || y(before.position) !== y(p.position)
      || before.down !== p.down || before.hasBall !== p.hasBall;
  });
  const movedFrom = comparing ? baseline?.players.filter(before => changes.some(p => p.id === before.id
    && (x(before.position) !== x(p.position) || y(before.position) !== y(p.position)))) : [];
  const moves = log.slice(0, step).filter(e => e.kind === 'move');
  return (
    <section className="action-timeline" aria-label="Read-only timeline">
      {branches.length > 1 && <div className="action-timeline__rail" aria-label="Compare universes" role="group"
        onMouseLeave={() => setHover(null)}>
        {branches.map(branch => (
          <button type="button" key={branch.id} aria-pressed={id === branch.id}
            onMouseEnter={() => { if (!playing) setHover(branch.id); }}
            onFocus={() => { if (!playing) setHover(branch.id); }}
            onBlur={() => setHover(null)}
            onClick={() => { setPlaying(false); setIndex(null); setHover(null); setOther(branch.isViewed ? null : branch.id); }}>
            {branch.number} · {branch.isViewed ? 'Current' : branch.status === 'needs-attention' ? 'Needs a plan' : branch.label}
          </button>
        ))}
      </div>}
      <svg viewBox="0 0 26 15" role="img" aria-label={comparing ? 'Changed positions' : 'Route at step ' + step}>
        <rect width="26" height="15" fill="#204d39" />
        <path d="M1 0V15 M13 0V15 M25 0V15 M0 4H26 M0 11H26" stroke="#a3c2a7" strokeWidth=".06" />
        {!comparing && moves.map((m,i) => (
          <line key={i} x1={x(m.from)} y1={y(m.from)} x2={x(m.to)} y2={y(m.to)} stroke="#69cbff" strokeWidth=".17" />
        ))}
        {!comparing && moves.map((m,i) => (
          <circle key={i} cx={x(m.from)} cy={y(m.from)} r=".21" fill="#69cbff" stroke="#123242" strokeWidth=".07" />
        ))}
        {movedFrom?.filter(p => onPitch(p.position)).map(p => (
          <circle key={p.id} cx={x(p.position)} cy={y(p.position)} r=".42" fill="none" stroke="#fff1c9"
            strokeWidth=".08" strokeDasharray=".16 .12" />
        ))}
        {frame.players.filter(p => onPitch(p.position)).map(p => (
          <g key={p.id} transform={`translate(${x(p.position)} ${y(p.position)})`}
            opacity={comparing && !changes.includes(p) ? .23 : 1}>
            <title>{p.name}</title>
            <circle r=".4" fill={p.team === scenario.activeTeam ? '#73cbff' : '#ff9370'}
              stroke={(comparing ? changes.includes(p) : p.id === frame.actor) ? '#ffdc75' : '#0b2821'} strokeWidth=".13" />
            {p.down && <path d="M-.22 -.22L.22 .22M-.22 .22L.22 -.22" stroke="#10241e" strokeWidth=".12" />}
          </g>
        ))}
        {frame.ball && onPitch(frame.ball) && <circle cx={x(frame.ball)+.22} cy={y(frame.ball)-.22} r=".21" fill="#fff0ab" stroke="#281902" strokeWidth=".07" />}
      </svg>
      {!comparing && entry && <ReplayDice key={step} entry={entry} />}
      {comparing && !!movedFrom?.length && <small>Dashed rings show positions on your line.</small>}
      {comparing ? <div>Universe {branches.find(b => b.id === id)?.number} · {changes.map(p => p.name + (onPitch(p.position) ? '' : ' off pitch')).join(', ') || 'Same player positions'}</div>
        : <div>{entry ? entry.pieceName + ' · ' + describe(entry) + ' · ' + pct(entry.cumulativeProb) : 'Starting formation'}</div>}
      {!comparing && (
        <div className="timeline-risk" role="group" aria-label="Step probability">
          <div>Before <strong>{pct(beforeStep)}</strong></div>
          {entry?.kind === 'block'
            ? <div>Block <strong>Split</strong></div>
            : <div>Step <strong>{pct(entry?.actionProb ?? 1)}</strong></div>}
          <div>After <strong>{pct(entry?.cumulativeProb ?? 1)}</strong></div>
          {penalties.length > 0 && <small>{penalties.join(' · ')}</small>}
          {entry?.kind === 'block' && <small>{entry.diceCount} block {entry.diceCount === 1 ? 'die' : 'dice'} · {entry.picker} picks · {entry.acceptedFaces.map(face => face.replaceAll('-', ' ')).join(', ')}. The tree weights this split.</small>}
        </div>
      )}
      {!comparing && <>
        <div ref={rail} className="action-timeline__rail" role="group" aria-label="Inspect steps">
          {Array.from({ length: log.length + 1 }, (_, i) => (
            <button key={i} type="button" aria-pressed={i === step} onClick={() => seek(i)}
              aria-label={i ? 'Step ' + i + ' · ' + describe(log[i-1]) : 'Starting formation'}
              className={log[i-1]?.kind === 'block' ? 'timeline-split' : ''}>{i}</button>
          ))}
        </div>
        <div className="action-timeline__controls">
          <button type="button" onClick={() => {
            if (step === log.length) setIndex(0);
            setPlaying(!playing);
          }}>{playing ? 'Pause' : step === log.length ? 'Replay' : 'Play'}</button>
          <input type="range" min="0" max={log.length} value={step} aria-label="Timeline step"
            onChange={e => seek(e.currentTarget.valueAsNumber)} />
          <button type="button" aria-label="Double timeline speed" aria-pressed={fast} onClick={() => setFast(!fast)}>{fast ? '2×' : '1×'}</button>
        </div>
      </>}
    </section>
  );
}

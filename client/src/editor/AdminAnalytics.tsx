import { useCallback, useEffect, useState } from 'react';
import type { EngagementAnalytics, GrowthPeriod } from '../../../shared/analyticsStatistics.js';
import { fetchEngagementAnalytics } from './editorApi';

interface Props { idToken: string | null; refreshKey?: number }
type WindowDays = 7 | 30 | 90 | 365;

function number(value: number | null, digits = 0): string {
  return value === null ? 'N/A' : value.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function percent(value: number | null): string {
  return value === null ? 'N/A' : `${(value * 100).toFixed(1)}%`;
}

function duration(seconds: number | null): string {
  if (seconds === null) return 'N/A';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  return `${(seconds / 60).toFixed(1)}m`;
}

function label(value: string): string {
  return value.replaceAll('-', ' ').replace(/\b\w/g, character => character.toUpperCase());
}

function puzzleCounterRows(
  puzzles: EngagementAnalytics['puzzles'],
  key: 'stopDepth' | 'lastActions',
): Array<{ name: string; count: number }> {
  const counts: Record<string, number> = {};
  puzzles.forEach(puzzle => Object.entries(puzzle[key]).forEach(([name, count]) => {
    counts[name] = (counts[name] ?? 0) + count;
  }));
  return Object.entries(counts).map(([name, count]) => ({ name, count }));
}

function Bars({ rows, valueKey = 'count' }: { rows: Array<Record<string, string | number | null>>; valueKey?: string }) {
  const maximum = Math.max(1, ...rows.map(row => Number(row[valueKey]) || 0));
  return (
    <div className="admin-analytics__bars">
      {rows.map(row => {
        const name = String(row.stage ?? row.label ?? row.name ?? row.value);
        const value = Number(row[valueKey]) || 0;
        return (
          <div className="admin-analytics__bar" key={name}>
            <span>{label(name)}</span>
            <span className="admin-analytics__bar-track" aria-hidden="true">
              <span style={{ width: `${value / maximum * 100}%` }} />
            </span>
            <strong>{value.toLocaleString()}</strong>
          </div>
        );
      })}
    </div>
  );
}

function Trend({ rows }: { rows: EngagementAnalytics['trend'] }) {
  const width = 720;
  const height = 180;
  const maximum = Math.max(1, ...rows.flatMap(row => [row.starts, row.completions]));
  const points = (key: 'starts' | 'completions') => rows.map((row, index) => {
    const x = rows.length <= 1 ? 0 : index / (rows.length - 1) * width;
    const y = height - row[key] / maximum * (height - 12);
    return `${x},${y}`;
  }).join(' ');
  return (
    <figure className="admin-analytics__trend">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Game activity trend with ${rows.reduce((sum, row) => sum + row.starts, 0)} puzzle starts and ${rows.reduce((sum, row) => sum + row.completions, 0)} completions`}>
        <polyline className="admin-analytics__line admin-analytics__line--starts" points={points('starts')} />
        <polyline className="admin-analytics__line admin-analytics__line--completions" points={points('completions')} />
      </svg>
      <figcaption><span>Puzzle Starts</span><span>Completions</span></figcaption>
      <details>
        <summary>Exact daily values</summary>
        <div className="admin-statistics__table-wrap">
          <table className="admin-statistics__table admin-analytics__daily-table">
            <thead><tr><th>Date</th><th>Game Sessions</th><th>Engaged</th><th>Starts</th><th>Completions</th></tr></thead>
            <tbody>{rows.map(row => <tr key={row.date}><th>{row.date}</th><td>{row.gameSessions}</td><td>{row.engagedSessions}</td><td>{row.starts}</td><td>{row.completions}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const metrics = [
  ['visits', 'Visits'], ['newVisitors', 'New visitors'], ['logins', 'Logins'], ['newPlayers', 'New players'],
  ['players', 'Distinct players'], ['engaged', 'Active sessions'], ['starts', 'Puzzles started'], ['completed', 'Puzzles finished'],
] as const;

const series = {
  newPlayers: 'New players', visits: 'Visits', newVisitors: 'New visitors',
  logins: 'Logins', starts: 'Puzzles started', completed: 'Puzzles finished',
};

function ActivityHistory({ period }: { period: GrowthPeriod }) {
  const [metric, setMetric] = useState<keyof typeof series>(period.loginsAvailable ? 'newPlayers' : 'starts');
  const [selected, setSelected] = useState<number>();
  const { history, interval, visitsSince } = period;
  const traffic = metric === 'visits' || metric === 'newVisitors';
  const since = traffic ? Date.parse(visitsSince ?? '') : -Infinity;
  const values = history.map(point => point[metric]);
  const peak = Math.max(...values);
  const index = selected ?? values.lastIndexOf(peak);
  const stamp = (time: number) => new Date(time).toLocaleString(undefined, {
    ...(period.days > 1 ? { month: 'short', day: 'numeric' } as const : {}),
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const end = history[index].end;
  const slot = (i: number) => {
    if (traffic && !(history[i].end >= since)) return 'No tracking';
    return number(values[i]) + (history[i].end - interval < since ? ' (partial)' : '');
  };
  const intervalLabel = period.days < 1 ? '5 min' : period.days === 1 ? 'hour' : 'day';
  const description = stamp(end - interval) + ' – ' + stamp(end) + ' · ' + slot(index);
  return (
    <section className="growth-history" aria-label="Activity over time">
      <header>
        <select aria-label="Chart metric" value={metric} onChange={event => {
          setMetric(event.target.value as keyof typeof series);
          setSelected(undefined);
        }}>
          {Object.entries(series).map(([key, title]) => <option key={key} value={key}
            disabled={!period.loginsAvailable && (key === 'logins' || key === 'newPlayers')}>{title}</option>)}
        </select>
        <div className="growth-history__value">
          <span>{peak > 0 && values[index] === peak ? 'Peak' : 'Selected'} · per {intervalLabel}</span>
          <strong>{description}</strong>
        </div>
      </header>
      <div className="growth-history__plot">
        {history.map((point, i) => (
          <div key={point.end} aria-hidden="true" className={i === index ? 'is-selected' : ''}
            data-missing={traffic && !(point.end >= since)}>
            <i style={{ height: (peak ? values[i] / peak * 100 : 0) + '%' }} />
          </div>
        ))}
        <input type="range" min={0} max={values.length - 1} value={index}
          aria-label="Inspect activity interval" aria-valuetext={description}
          onChange={event => setSelected(Number(event.target.value))} />
      </div>
      <div className="growth-history__axis"><span>{stamp(history[0].end - interval)}</span>
        <span>{stamp(history[history.length - 1].end)}</span></div>
      <p>Tap or drag across the bars for exact counts. Times are local.</p>
      {traffic && period.visitsPartial && <p>Striped intervals predate visit tracking.</p>}
      {metric === 'logins' && (period.incomplete || period.undatedLogins > 0) &&
        <p>Only logins with known times appear in the chart. Older repeat logins may be missing.</p>}
    </section>
  );
}

function Growth({ periods, generatedAt }: { periods: GrowthPeriod[]; generatedAt: string }) {
  const [days, setDays] = useState(1);
  const period = periods.find(row => row.days === days);
  if (!period) return null;
  const range = (length: number) => length < 1 ? '1 hour' : length === 1 ? '24 hours' : length + ' days';
  const { current, previous } = period;
  return (
    <section className="growth" aria-label="Player growth">
      <header>
        <div><h2>Players and activity</h2>
          <p>Last {range(days)} vs previous {range(days)} · Updated {new Date(generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <div role="group" aria-label="Growth period">
          {[...periods].sort((a, b) => a.days - b.days).map(row => <button key={row.days} type="button" aria-pressed={days === row.days}
            onClick={() => setDays(row.days)}>{range(row.days)}</button>)}
        </div>
      </header>
      <div className="growth__grid" aria-live="polite">
        {metrics.map(([key, title]) => {
          const traffic = key === 'visits' || key === 'newVisitors';
          const login = key === 'logins' || key === 'players' || key === 'newPlayers';
          const unavailable = traffic ? !period.visitsSince : login && !period.loginsAvailable;
          const partial = traffic ? period.visitsPartial : key === 'logins' && period.incomplete;
          const comparable = !unavailable && !partial && (traffic ? period.visitsComparable
            : !((key === 'players' || key === 'logins') && period.incompletePrevious));
          const count = current[key];
          const before = previous[key];
          const delta = count - before;
          const up = delta > 0;
          const change = before ? (Math.abs(delta) / before).toLocaleString(undefined, {
            style: 'percent', maximumFractionDigits: 1,
          }) : '';
          return (
            <article key={key} aria-label={title} className="growth__metric">
              <h3>{title}</h3>
              <strong>{unavailable ? '—' : number(count) + (partial && !traffic ? '+' : '')}</strong>
              {comparable ? <>
                <span className={delta === 0 ? '' : up ? 'growth__up' : 'growth__down'}>
                  {delta === 0 ? 'No change' : (up ? '↑ +' : '↓ −') + number(Math.abs(delta)) + (change ? ' · ' + change : ' from zero')}
                </span>
                <small>Previously {number(before)}</small>
              </> : <small>{unavailable ? (traffic ? 'Awaiting visits' : 'Unavailable')
                : partial ? (traffic ? 'Partial period' : 'Minimum recorded') : 'Building history'}</small>}
            </article>
          );
        })}
      </div>
      {period.loginsAvailable && current.players > 0 && (
        <div className="growth-mix">
          <div><b>{number(current.newPlayers)} new</b><span>{number(current.players - current.newPlayers)} returning</span></div>
          <div aria-hidden="true"><i style={{ width: (current.newPlayers / current.players * 100) + '%' }} /></div>
        </div>
      )}
      {!!period.history?.length && <ActivityHistory key={days} period={period} />}
      {period.visitsSince && !period.visitsComparable && <p>Visit tracking started {new Date(period.visitsSince).toLocaleString()}. Comparisons appear after two full periods.</p>}
      <details>
        <summary>How these numbers are counted</summary>
        <p>A visit is one browser tab session, renewed after 30 minutes of inactivity. New visitors are estimated from browsers without previous local game analytics. Clearing storage or changing devices can count someone again. {number(period.unknown)} visits had unknown browser history.</p>
        <p>Logins include guests and restored profiles on each game load. Distinct players count each signed-in account or guest name once. New players logged in for the first time. Older records may lack repeat login dates. A plus after a count means it is a minimum.</p>
        <p>Returning players first logged in before this period. Active sessions include a gameplay action. Starts and finishes count attempts, including repeat plays. These anonymous activity totals are independent of login records.</p>
      </details>
    </section>
  );
}

export function AdminAnalytics({ idToken, refreshKey }: Props) {
  const [windowDays, setWindowDays] = useState<WindowDays>(30);
  const [analytics, setAnalytics] = useState<EngagementAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try { setAnalytics(await fetchEngagementAnalytics(idToken, windowDays)); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'Could not load engagement analytics.'); }
    finally { setLoading(false); }
  }, [idToken, windowDays]);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load, refreshKey]);

  return (
    <section className="admin-analytics" aria-labelledby="engagement-title">
      {!!analytics?.growth?.length && <Growth periods={analytics.growth} generatedAt={analytics.generatedAt} />}
      <div className="admin-statistics__panel-heading admin-analytics__heading">
        <div>
          <h2 id="engagement-title">Engagement</h2>
          <p>Anonymous puzzle play, completion, and drop-off statistics.</p>
        </div>
        <button className="btn btn--secondary" disabled={loading} onClick={() => { void load(); }}>{loading ? 'Loading...' : 'Refresh'}</button>
      </div>
      <div className="admin-statistics__notice">
        Visits are counted without a persistent visitor ID.
        Open attempts become inferred inactive/closed after 30 minutes. Game-session detail is retained for 13 months.
      </div>
      <div className="admin-statistics__window" role="group" aria-label="Engagement period">
        {([7, 30, 90, 365] as const).map(days => <button
          key={days} className={`btn btn--secondary${windowDays === days ? ' admin-statistics__window--active' : ''}`}
          aria-pressed={windowDays === days} onClick={() => setWindowDays(days)}>{days} days</button>)}
      </div>
      {error && <div className="admin-statistics__error" role="alert"><p>{error}</p><button className="btn btn--secondary" onClick={() => { void load(); }}>Try Again</button></div>}
      {!analytics && loading && <p className="admin-statistics__status" role="status">Loading engagement analytics...</p>}
      {analytics && (
        <>
          <div className="admin-statistics__cards admin-analytics__cards" aria-label="Engagement summary">
            {[
              ['Game Sessions', number(analytics.overview.gameSessions)],
              ['Engaged Sessions', number(analytics.overview.engagedSessions)],
              ['Puzzle Starts', number(analytics.overview.puzzleStarts)],
              ['Completions', number(analytics.overview.puzzleCompletions)],
              ['Completion Rate', percent(analytics.overview.completionRate)],
              ['Median Active Time', duration(analytics.overview.medianActiveSeconds)],
            ].map(([name, value]) => <article className="admin-statistics__card" key={name}><span>{name}</span><strong>{value}</strong><small>Last {windowDays} days</small></article>)}
          </div>

          <section className="admin-statistics__panel">
            <div className="admin-statistics__panel-heading"><div><h2>Starts and Completion Trend</h2><p>{analytics.periodStart.slice(0, 10)} to {analytics.periodEnd.slice(0, 10)} UTC</p></div></div>
            <Trend rows={analytics.trend} />
          </section>

          <div className="admin-analytics__two-column">
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Attempt Funnel</h2><Bars rows={analytics.funnel} /></section>
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Active Time</h2><Bars rows={analytics.activeTimeDistribution} /></section>
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Puzzles per Game Session</h2><Bars rows={analytics.puzzlesPerSessionDistribution} /></section>
          </div>

          <section className="admin-statistics__panel">
            <div className="admin-statistics__panel-heading"><div><h2>Puzzle Drop-off</h2><p>Starts, meaningful play, completion, restart, leave, and inferred inactivity.</p></div></div>
            <div className="admin-statistics__table-wrap">
              <table className="admin-statistics__table admin-analytics__puzzle-table">
                <thead><tr><th>Puzzle</th><th>Starts</th><th>Engaged</th><th>Completed</th><th>Rate</th><th>Restarts</th><th>Leaves</th><th>Inactive</th><th>Median Time</th></tr></thead>
                <tbody>{analytics.puzzles.map(puzzle => <tr key={puzzle.scenarioId}>
                  <th><strong>{puzzle.scenarioName}</strong><span>{puzzle.scenarioId}</span></th>
                  <td>{puzzle.starts}</td><td>{puzzle.engaged}</td><td>{puzzle.completions}</td><td>{percent(puzzle.completionRate)}</td>
                  <td>{puzzle.restarts}</td><td>{puzzle.explicitLeaves}</td><td>{puzzle.inactive}</td><td>{duration(puzzle.medianActiveSeconds)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>

          <div className="admin-analytics__two-column">
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Incomplete Attempt Depth</h2><Bars rows={puzzleCounterRows(analytics.puzzles, 'stopDepth')} /></section>
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Last Action Before Stop</h2><Bars rows={puzzleCounterRows(analytics.puzzles, 'lastActions')} /></section>
          </div>

          <div className="admin-analytics__two-column">
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Gameplay Actions</h2><Bars rows={analytics.actions} /></section>
            <section className="admin-statistics__panel admin-analytics__padded"><h2>Attempt Outcomes</h2><Bars rows={analytics.outcomes} /></section>
          </div>

          <section className="admin-statistics__panel admin-analytics__padded">
            <h2>Tutorial Funnel</h2>
            <Bars rows={[
              { stage: 'Series Starts', count: analytics.seriesFunnel.starts },
              ...analytics.seriesFunnel.stages.map(stage => ({ stage: `Puzzle ${stage.position}: ${stage.scenarioId}`, count: stage.completions })),
              { stage: 'Series Completed', count: analytics.seriesFunnel.completions },
            ]} />
          </section>

          <section className="admin-statistics__panel admin-analytics__padded"><h2>Interactions</h2><Bars rows={analytics.interactions.slice(0, 20)} /></section>
        </>
      )}
    </section>
  );
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEngagementAnalytics } from './analyticsStatistics.js';

function session(id, startedAt, attempts = [], extra = {}) {
  return {
    schemaVersion: 1, sessionId: id, startedAt,
    lastSeenAt: startedAt, activeSeconds: 120, attempts, seriesRuns: [], interactions: {}, ...extra,
  };
}

test('builds a session funnel and distinguishes completion from abandonment', () => {
  const now = '2026-08-19T12:00:00.000Z';
  const sessions = [
    session('s1', '2026-08-18T10:00:00.000Z', [{
      id: 'a1', scenarioId: 'scenario-001', scenarioName: 'Opening Drive', startedAt: '2026-08-18T10:01:00.000Z',
      engagedAt: '2026-08-18T10:02:00.000Z', endedAt: '2026-08-18T10:03:00.000Z', outcome: 'completed', activeSeconds: 60,
      actionCounts: { move: 2 }, committedActions: 2, activatedPieces: 1, lastAction: 'move',
    }]),
    session('s2', '2026-08-19T10:00:00.000Z', [{
      id: 'a2', scenarioId: 'scenario-001', scenarioName: 'Opening Drive', startedAt: '2026-08-19T10:01:00.000Z',
      engagedAt: null, endedAt: null, outcome: null, activeSeconds: 0, actionCounts: {}, committedActions: 0, activatedPieces: 0, lastAction: null,
    }]),
  ];
  const result = buildEngagementAnalytics({ sessions, generatedAt: now, windowDays: 7 });

  assert.equal(result.overview.gameSessions, 2);
  assert.equal(result.overview.puzzleCompletions, 1);
  assert.equal(result.puzzles[0].inactive, 1);
  assert.deepEqual(result.funnel.map(stage => stage.count), [2, 1, 1]);
});

test('growth compares adjacent windows and never joins logins to visits', () => {
  const now = '2026-08-19T12:00:00.000Z';
  const yesterday = '2026-08-18T12:00:00.000Z';
  const today = '2026-08-19T11:10:00.000Z';
  const sessions = [
    session('a', '2026-08-15T11:00:00.000Z', [], { visitor: 'new' }),
    session('b', yesterday, [{ startedAt: yesterday, engagedAt: today, endedAt: now, outcome: 'completed' }], { visitor: 'returning' }),
    session('c', today, [], { visitor: 'new', activeSeconds: 0 }),
  ];
  const logins = [
    { firstLoginAt: yesterday, lastLoginAt: now, loginCount: 4, name: 'private',
      repeatMinutes: { [Date.parse(today) / 60000]: 2 } },
    { firstLoginAt: today, lastLoginAt: today, loginCount: 1 },
  ];
  const result = buildEngagementAnalytics({ sessions, logins, generatedAt: now });
  const [day, week] = result.growth;
  assert.deepEqual(day.current, { visits: 1, newVisitors: 1, logins: 4, players: 2,
    newPlayers: 1, starts: 0, engaged: 1, completed: 1 });
  assert.equal(day.previous.logins, 1);
  assert.equal(day.previous.starts, 1);
  assert.equal(day.visitsComparable, true);
  assert.equal(week.visitsComparable, false);
  assert.equal(week.current.players, 2);
  assert.equal(week.current.logins, 5);
  assert.equal(JSON.stringify(result).includes('private'), false);
  assert.equal(result.puzzlesPerSessionDistribution[0].count, 1);
});

test('legacy logins show a lower bound only where repeat dates are missing', () => {
  const lastLoginAt = '2026-08-19T11:00:00Z';
  const [day, week] = buildEngagementAnalytics({
    sessions: [], generatedAt: '2026-08-19T12:00:00Z',
    logins: [{ firstLoginAt: '2026-08-17T10:00:00Z', lastLoginAt, loginCount: 9 }],
  }).growth;
  assert.equal(day.incomplete, true);
  assert.equal(day.current.logins, 1);
  assert.equal(day.visitsSince, null);
  assert.equal(week.current.logins, 9);
  assert.equal(week.incomplete, false);
});

test('missing login storage differs from an empty login list', () => {
  const unavailable = buildEngagementAnalytics({ sessions: [] });
  const empty = buildEngagementAnalytics({ sessions: [], logins: [] });
  assert.equal(unavailable.growth[0].loginsAvailable, false);
  assert.equal(empty.growth[0].loginsAvailable, true);
  assert.equal(empty.growth[0].current.logins, 0);
});

test('last hour places activity on the correct side of each five-minute boundary', () => {
  const now = '2026-08-19T12:00:00Z';
  const sessions = ['11:00', '11:05', '11:06', '12:00', '12:01'].map((clock, index) => {
    const at = '2026-08-19T' + clock + ':00Z';
    return session(String(index), at, [{ startedAt: at, endedAt: at, outcome: 'completed' }], { visitor: 'new' });
  });
  const logins = [{ firstLoginAt: '2026-08-19T11:05:00Z', lastLoginAt: now, loginCount: 5 }];
  const { growth } = buildEngagementAnalytics({ sessions, logins, generatedAt: now });
  const hour = growth.find(row => row.days < 1);
  assert.equal(hour.interval, 300000);
  assert.equal(hour.previous.visits, 1);
  assert.equal(hour.current.visits, 3);
  assert.deepEqual(hour.history.map(row => row.visits), [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.equal(hour.history[0].newPlayers, 1);
  assert.equal(hour.undatedLogins, 3);
  for (const period of growth) {
    for (const key of ['visits', 'newVisitors', 'newPlayers', 'starts', 'completed', 'logins']) {
      const dated = period.history.reduce((sum, row) => sum + row[key], 0);
      assert.equal(dated + (key === 'logins' ? period.undatedLogins : 0), period.current[key]);
    }
  }
});

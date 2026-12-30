import { blockBoardStates } from '../blockBranching';
import type { ActionLogEntry, LeaderboardEntry, Position, Scenario } from '../types';

const at = (a: Position, b: Position) => a.col === b.col && a.row === b.row;
export const onPitch = (p: Position) => p.col >= 0 && p.col < 15 && p.row >= 0 && p.row < 26;

// A read-only storyboard. Copy the roster before applying each recorded event.
// Never ask the game to play a click or roll the block dice a second time.
export function storyboard(scenario: Scenario, log: readonly ActionLogEntry[]) {
  const players = scenario.pieces.map(p => ({ ...p, down: !!p.down }));
  let ball = players.find(p => p.hasBall)?.position ?? scenario.ballPosition ?? null;
  function snapshot(actor?: string) {
    return { players: players.map(p => ({ ...p })), ball, actor };
  }
  const frames = [snapshot()];
  for (const e of log) {
    const actor = players.find(p => p.name === e.pieceName && at(p.position,e.from))
      ?? players.find(p => p.name === e.pieceName);
    if (!actor) return null;
    const receiver = players.find(p => at(p.position,e.to));
    switch (e.kind) {
      case 'move':
        actor.position = e.to;
        if (e.pickupTarget != null) actor.hasBall = true;
        if (actor.hasBall) ball = e.to;
        break;
      case 'handoff':
      case 'pass':
        actor.hasBall = false;
        ball = e.to;
        if (receiver && e.kind === 'handoff') receiver.hasBall = true;
        break;
      case 'pass-catch':
        actor.hasBall = true;
        ball = e.to;
        break;
      case 'block': {
        if (!receiver) return null;
        const outcome = blockBoardStates(actor.skills, receiver.skills).states
          .find(state => state.faces.includes(e.resolvedFace));
        if (outcome) receiver.down = outcome.defenderFalls;
        else actor.down = true;
        if (e.pushes?.length) {
          for (const push of e.pushes) {
            const displaced = players.find(p => p.id === push.pieceId);
            if (displaced) {
              if (displaced.hasBall && !onPitch(push.to)) {
                ball = push.from;
                displaced.hasBall = false;
              }
              displaced.position = push.to;
            }
          }
        } else if (e.pushTo) receiver.position = e.pushTo;
        for (const p of players) {
          if (p.hasBall) ball = p.position;
          if (p.down) p.hasBall = false;
        }
        break;
      }
      case 'foul':
        // The injury chance is the result. There is no simulated removal.
        break;
    }
    frames.push(snapshot(actor.id));
  }
  return frames;
}

export function benchmarks(scores: readonly LeaderboardEntry[], local: readonly string[], userId?: string) {
  const ids = new Set(Array.isArray(local) ? local : []);
  let leader: LeaderboardEntry | undefined;
  let personal: LeaderboardEntry | undefined;
  for (const row of scores) {
    if (!leader || row.probability > leader.probability) leader = row;
    if ((ids.has(row.id) || (userId && row.userId === userId))
      && (!personal || row.probability > personal.probability)) personal = row;
  }
  return { leader, personal };
}

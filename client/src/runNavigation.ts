import { isRunComplete, runSummary, selectBranch, viewedLine, type BranchRun } from './branchRun';

export interface ScoreNotice {
  id: string;
  before: number;
  after: number;
  count: number;
}

export interface Navigation {
  run: BranchRun;
  notice?: ScoreNotice;
}

export type Transition = (run: BranchRun) => BranchRun;

// Advance only on the scoring transition. Selecting an already scored board
// for review must never bounce the player straight back to an open board.
export function navigate(previous: Navigation, change: Transition): Navigation {
  const run = change(previous.run);
  if (run === previous.run) return previous;
  const current = viewedLine(run);
  const old = previous.run.lines[current.id];
  const source = previous.notice && run.lines[previous.notice.id];
  const notice = source && !source.split && !source.conceded && source.state.phase !== 'playing'
    && source.startState === previous.run.lines[source.id]?.startState ? previous.notice : undefined;
  if (!current.parentId || isRunComplete(run)) return { run };

  const justScored = current.state.phase !== 'playing' && !current.conceded
    && (!old || old.state.phase === 'playing');
  const justConceded = current.conceded && !old?.conceded;
  if (!justScored && !justConceded) return { run, notice };

  const lines = Object.values(run.lines);
  const next = lines.find(line => !line.split && !line.conceded && line.state.phase === 'playing');
  if (!next) return { run };
  return {
    run: selectBranch(run, next.id),
    notice: justScored ? {
      id: current.id,
      before: runSummary(previous.run).score,
      after: runSummary(run).score,
      count: lines.filter(line => !line.split && !line.conceded && line.state.phase !== 'playing'
        && (previous.run.lines[line.id]?.state.phase ?? 'playing') === 'playing').length,
    } : notice,
  };
}

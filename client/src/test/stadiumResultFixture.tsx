// Browser-only drill. Rewind the first outcome so its route is independent
// of the others. No app API calls, score submissions or stored preferences.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { humanBlocker, humanThrower, makeState, orcBlocker } from './gameState';
import { applyClick } from '../useGameState';
import { blockOutcomeProbabilities } from '../bfs';
import {
  branchStrip, branchTreeView, choosePush, clickSquare, isRunComplete, resetBranchToPoint,
  runSummary, selectBranch, splitOnBlock, startRun,
} from '../branchRun';
import { navigate, type Navigation } from '../runNavigation';
import { BranchStrip } from '../BranchStrip';
import { SubmitModal } from '../SubmitModal';

const attacker = humanBlocker({ id: 'attacker', position: { col: 7, row: 10 }, skills: ['Block'] });
const defender = orcBlocker({ id: 'defender', position: { col: 7, row: 9 } });
const carrier = humanThrower({ id: 'carrier', position: { col: 5, row: 1 } });
const pieces = [attacker, defender, carrier];
const push = { col: 7, row: 8 };

function initial(): Navigation {
  const selected = applyClick(makeState(pieces), attacker.position);
  const split = splitOnBlock(startRun({
    ...selected, blockChoice: {
      defenderId: 'defender', isBlitz: false, diceCount: 1, picker: 'attacker',
      attackerAssists: 0, defenderAssists: 0, outcomeProbs: blockOutcomeProbabilities(1, 'attacker'),
    },
  }));
  const separate = resetBranchToPoint(choosePush(split, push, false), split.viewedId);
  return { run: choosePush(separate, push, false) };
}

export function Fixture() {
  const [navigation, setNavigation] = useState(initial);
  const { run, notice } = navigation;
  const branches = branchStrip(run);
  const summary = runSummary(run);
  return (
    <div className="app app--game app--playbook app--compact" data-stadium="overhead" data-motion="off">
      <BranchStrip compact branches={branches} tree={branchTreeView(run)} notice={notice}
        onDismissNotice={() => setNavigation({ run })}
        score={summary.score} deadWeight={summary.deadWeight}
        onSelect={id => setNavigation(navigate(navigation, prev => selectBranch(prev, id)))} />
      <div className="game-area">
        <button type="button" style={{ alignSelf: 'center' }}
          onClick={() => setNavigation(navigate(navigation, prev =>
            clickSquare(clickSquare(prev, carrier.position), { col: 5, row: 0 })))}>
          Score this route
        </button>
      </div>
      {isRunComplete(run) && <SubmitModal
        scenario={{ id: 'fixture', name: 'Goal line', description: '', activeTeam: 'human', pieces }}
        actionLog={[]} analysis={{ run, branches, summary }} signedInName="Coach"
        onSubmit={() => root.unmount()} onDismiss={() => root.unmount()} />}
    </div>
  );
}

const root = createRoot(document.body.appendChild(document.createElement('div')));
root.render(<Fixture />);

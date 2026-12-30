import { branchSummaryGroups, type BranchRun, type BranchStripEntry } from './branchRun';
import type { BranchSummary } from './blockBranchTree';
import { BLOCK_FACE_LABELS } from './blockDiceAssets';
import { pct } from './scoreFormat';
import './BranchRunSummary.css';

export interface Analysis {
  run: BranchRun;
  summary: BranchSummary;
  branches: BranchStripEntry[];
}

/** Leaf weights already include the successful rolls on the route.
 * Multiplying by the route chance again would count those rolls twice. */
export function BranchRunSummary({ analysis, onReplay }: {
  analysis: Analysis;
  onReplay: (ids: string[]) => void;
}) {
  const { run, branches, summary } = analysis;
  const groups = branchSummaryGroups(run);
  const scores = branches.filter(branch => branch.status === 'scored');
  return (
    <section className="result-routes">
      <h3>{scores.length} of {branches.length} universes scored</h3>
      <p>Universes that followed the same moves are grouped. Select a row to replay.</p>
      <ul className="branch-summary__branches" aria-label="Score contributions">
        {groups.map(group => {
          const members = branches.filter(branch => group.ids.includes(branch.id));
          const contribution = members.reduce((total, branch) =>
            total + (branch.status === 'scored' ? branch.weight : 0), 0);
          const rolls = group.outcomes.map(outcome =>
            outcome.blockLabel + ': ' + outcome.faces.map(face => BLOCK_FACE_LABELS[face]).join(', ')).join(' → ');
          return (
            <li key={group.ids.join('-')}>
              <button type="button" className="result-route" onClick={() => onReplay(group.ids)}
                aria-label={`View ${group.merged ? 'merged outcomes' : 'outcome'}: ${rolls}, score contribution ${pct(contribution)}`}>
                <span>
                  <b>{group.merged ? members.length + ' linked universes' : 'Universe ' + members[0].number}</b>
                  <small>{group.merged ? members.map(b => b.number).join(' · ') : group.label}</small>
                </span>
                <span>{members.every(b => b.status === 'conceded') ? 'Given up' : 'Score contribution'}
                  <b>{pct(contribution)}</b>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
      {summary.score > 0 && <p>Average block dice on scoring routes · {summary.expectedDice.toFixed(1)}</p>}
    </section>
  );
}

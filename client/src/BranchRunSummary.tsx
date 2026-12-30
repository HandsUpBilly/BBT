import { useId, useState } from 'react';
import { branchSummaryGroups, branchTreeView, type BranchRun, type BranchStripEntry } from './branchRun';
import type { BranchSummary } from './blockBranchTree';
import type { PitchOrientation } from './Pitch';
import type { Scenario } from './types';
import { useModalFocus } from './useModalFocus';
import { ActionLogDetail } from './ActionLogDetail';
import { BranchReviewGraphic } from './BranchReviewGraphic';
import { BranchTreeGraphic } from './BranchTreeGraphic';
import { BLOCK_FACE_LABELS } from './blockDiceAssets';
import './SubmitModal.css'; // shared modal-backdrop/modal styles
import './BranchRunSummary.css';

interface Props {
  replay?: boolean;
  scenarioName: string;
  scenario: Scenario;
  orientation?: PitchOrientation;
  /** Source of each branch's full action log, for the per-branch drill-down. */
  run: BranchRun;
  summary: BranchSummary;
  branches: BranchStripEntry[];
  onSubmit: (name: string) => void;
  onDismiss: () => void;
  defaultName?: string;
  signedInName?: string;
  /** Submission failure — keeps the dialog open so the player can retry. */
  error?: string;
  seriesMode?: boolean;
  continueLabel?: string;
  onReviewBoard?: () => void;
}

function pct(value: number): string {
  if (value > 0 && value < 0.005) return '<1%';
  return `${Math.round(value * 100)}%`;
}

function diceRollSummary(outcomes: BranchStripEntry['outcomes']): string {
  return outcomes.map(outcome =>
    `${outcome.blockLabel}: ${outcome.faces.map(face => BLOCK_FACE_LABELS[face]).join(', ')}`,
  ).join(' → ');
}

/**
 * End-of-run readout for the branching model, and its submission step.
 *
 * The breakdown is the point: a single percentage hides which branch cost what,
 * and that is exactly the thing the player is here to learn. The submission
 * carries the branch tree alongside the score so the server can recompute it —
 * a policy score is a sum over the branches that meet the puzzle objective, not the
 * product of one line's rolls.
 *
 * Every branch row is a way in: clicking one swaps this same dialog to that
 * branch's own play diagram and move table — the identical view a completed
 * single-line puzzle gets, just scoped to one path through this run instead of
 * the whole board. `run` carries the full action log behind each row; `branches`
 * only carries the summary numbers the list itself needs.
 */
export function BranchRunSummary({
  replay, scenarioName, scenario, orientation, run, summary, branches, onSubmit, onDismiss, defaultName, signedInName, error,
  seriesMode = false, continueLabel, onReviewBoard,
}: Props) {
  const titleId = useId();
  const ref = useModalFocus<HTMLDivElement>(seriesMode ? undefined : onDismiss);
  const [name, setName] = useState(defaultName ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [detailIds, setDetailIds] = useState<string[] | null>(null);

  function runSubmit(value: string) {
    setSubmitting(true);
    void Promise.resolve(onSubmit(value)).finally(() => setSubmitting(false));
  }

  const submitName = signedInName || name.trim();

  const universeGroups = branchSummaryGroups(run);
  const detail = detailIds ? branches.find(b => b.id === detailIds[0]) ?? null : null;
  const detailGroup = detailIds ? universeGroups.find(group =>
    group.ids.length === detailIds.length && group.ids.every(id => detailIds.includes(id))) ?? null : null;
  const tree = branchTreeView(run);
  const scoredGroups = universeGroups.filter(group => group.status === 'scored');
  const givenUpGroups = universeGroups.filter(group => group.status === 'conceded');

  return (
    <div className="modal-backdrop">
      <div
        ref={ref}
        className={`modal branch-summary${detail ? ' branch-summary--detail' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        {detail ? (
          <>
            <header className="branch-summary__detail-header">
              <button type="button" className="branch-summary__back" onClick={() => setDetailIds(null)}>
                <span aria-hidden="true">←</span>
                <span>Back to summary</span>
              </button>
              <p className="branch-summary__detail-kicker">Universe review</p>
              <h2
                id={titleId}
                className="modal__title branch-summary__detail-title"
                aria-label={detailGroup?.merged ? `Merged outcomes: ${diceRollSummary(detailGroup.outcomes)}` : `Universe ${detail.number}: ${detail.path}`}
                title={detailGroup?.merged ? diceRollSummary(detailGroup.outcomes) : detail.path}
              >
                <span>{detailGroup?.merged ? 'Merged outcomes' : `Universe ${detail.number}`}</span>
                {' '}
                <span className="branch-summary__detail-outcome" aria-hidden="true">— {detailGroup?.merged ? diceRollSummary(detailGroup.outcomes) : detail.label}</span>
              </h2>
              <p className="branch-summary__detail-path" title={detail.path}>{detail.path}</p>
            </header>
            <div className="branch-summary__detail-scroll" data-testid="branch-detail-scroll">
              <ActionLogDetail
                replay={replay}
                key={detail.id}
                scenario={scenario}
                actionLog={run.lines[detail.id].state.actionLog}
                variant="review"
                orientation={orientation}
                diagramAside={tree && (
                  <BranchReviewGraphic tree={tree} highlightedBranchIds={detailIds ?? [detail.id]} />
                )}
              />
            </div>
          </>
        ) : (
          <>
            <h2 id={titleId} className="modal__title">{scenarioName}: run complete</h2>

            <p className="branch-summary__score">
              <strong>{pct(summary.score)}</strong>
              <span>OBJECTIVE CHANCE</span>
            </p>

            <dl className="branch-summary__breakdown">
              <div>
                <dt>Distinct universes scored</dt>
                <dd>{scoredGroups.length} of {universeGroups.length}</dd>
              </div>
              <div>
                <dt>Lost to knockdowns</dt>
                <dd>{pct(summary.deadWeight)}</dd>
              </div>
              <div>
                <dt>Lost to failed rolls</dt>
                <dd>{pct(summary.failedRollWeight)}</dd>
              </div>
              {givenUpGroups.length > 0 && (
                <div>
                  <dt>Given up on</dt>
                  <dd>{pct(summary.unresolvedWeight)}</dd>
                </div>
              )}
              {/*
                * Expected dice is averaged over the lines that actually score, so
                * a run that scores nowhere has nothing to average and would report
                * a flat 0.0 — which reads as a bug rather than as "not applicable".
                */}
              {summary.score > 0 && (
                <div>
                  <dt>Block dice rolled</dt>
                  <dd>{summary.expectedDice.toFixed(1)} on average</dd>
                </div>
              )}
            </dl>

            {tree && <BranchTreeGraphic tree={tree} onSelectBranches={setDetailIds} />}

            <ul className="branch-summary__branches" aria-label="Parallel Universes">
              {universeGroups.map(group => (
                <li key={group.ids.join('-')}>
                  <button
                    type="button"
                    className={`branch-summary__branch branch-summary__branch--${group.status}`}
                    aria-label={`View ${group.merged ? 'merged outcomes' : 'outcome'}: ${diceRollSummary(group.outcomes)}`}
                    onClick={() => setDetailIds(group.ids)}
                  >
                    <span className="branch-summary__branch-path" title={group.path}>
                      <span className="branch-summary__branch-number">{diceRollSummary(group.outcomes)}</span>
                      <span className="branch-summary__branch-outcome">— {group.label}</span>
                    </span>
                    <span className="branch-summary__branch-weight">{pct(group.weight)}</span>
                    <span className="branch-summary__branch-value">
                      {group.status === 'conceded' ? 'given up' : `scores ${pct(group.value)}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {error && <p className="submit-modal__error" role="alert">{error}</p>}

            {seriesMode ? (
              <p className="submit-modal__prompt">Submit to public rankings as <strong>{submitName}</strong></p>
            ) : signedInName ? (
              <p className="submit-modal__prompt">Submit as {signedInName}</p>
            ) : (
              <>
                <p className="submit-modal__prompt">Enter a public alias for the leaderboard:</p>
                <input
                  className="submit-modal__input"
                  type="text"
                  maxLength={32}
                  placeholder="Your public alias"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && submitName && !submitting && runSubmit(submitName)}
                  autoFocus
                />
              </>
            )}

            <div className="submit-modal__actions">
              <button
                className="modal__roll-btn"
                disabled={!submitName || submitting || summary.score <= 0}
                title={summary.score <= 0 ? 'A run that scores nowhere has nothing to submit' : undefined}
                onClick={() => runSubmit(submitName)}
              >
                {submitting ? 'Saving...' : error ? 'Try Again' : seriesMode ? continueLabel ?? 'Continue' : 'Submit Score'}
              </button>
              {onReviewBoard ? (
                <button className="modal__continue-btn" disabled={submitting} onClick={onReviewBoard}>
                  Review Board
                </button>
              ) : (
                <button className="modal__continue-btn" disabled={submitting} onClick={onDismiss}>
                  Skip
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

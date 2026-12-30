import { useContext, useId, useRef, useState } from 'react';
import { routeExplanation } from './routeExplanation';
import { ActionLogDetail } from './ActionLogDetail';
import touchdownLockup from './assets/touchdown-lockup.webp';
import type { PitchOrientation } from './Pitch';
import type { ActionLogEntry, Scenario } from './types';
import { useModalFocus } from './useModalFocus';
import { StadiumContext } from './stadium/context';
import { Finish } from './stadium/Finish';
import { BranchRunSummary, type Analysis } from './BranchRunSummary';
import { BranchStrip } from './BranchStrip';
import { BranchReviewGraphic } from './BranchReviewGraphic';
import { BranchTreeGraphic } from './BranchTreeGraphic';
import { branchTreeView } from './branchRun';
import { pct, changeInPoints } from './scoreFormat';
import './SubmitModal.css';
import './PuzzleResult.css';

interface Props {
  scenario: Scenario;
  actionLog: ActionLogEntry[];
  orientation?: PitchOrientation;
  analysis?: Analysis;
  personalBest?: number;
  onSubmit: (name: string) => void | Promise<void>;
  onDismiss: () => void;
  seriesMode?: boolean;
  continueLabel?: string;
  onReviewBoard?: () => void;
  onTryAnotherRoute?: () => void;
  defaultName?: string;
  signedInName?: string;
  error?: string;
}

type Panel = 'Overview' | 'Game tree' | 'Replay';

export function SubmitModal({
  scenario, actionLog, orientation, analysis, personalBest, onSubmit, onDismiss, seriesMode,
  continueLabel, onReviewBoard, onTryAnotherRoute, defaultName = '', signedInName, error,
}: Props) {
  const [name, setName] = useState(defaultName);
  const [submitting, setSubmitting] = useState(false);
  const [panel, setPanel] = useState<Panel>('Overview');
  const [selection, setSelection] = useState<string[]>([]);
  const [grouped, setGrouped] = useState(false);
  const titleId = useId();
  const session = useContext(StadiumContext);
  const dialogRef = useModalFocus<HTMLDivElement>();
  const replayButton = useRef<HTMLButtonElement>(null);
  const summary = analysis?.summary;
  const score = summary?.score ?? actionLog.at(-1)?.cumulativeProb ?? 1;
  const failed = score <= 0;
  const isFoul = scenario.objective === 'injure-by-foul';
  const title = failed ? 'No scoring route' : isFoul ? 'Foul injury probability'
    : scenario.objective === 'crowd-surf' ? 'Crowd surf!' : 'Touchdown!';
  const tree = analysis ? branchTreeView(analysis.run) : null;
  const branch = analysis && (analysis.branches.find(b => b.id === selection[0])
    ?? analysis.branches.find(b => b.status === 'scored') ?? analysis.branches[0]);
  const log = analysis && branch ? analysis.run.lines[branch.id].state.actionLog : actionLog;
  const results = [
    { label: 'Successful', value: score, color: '#7cd6a9' },
    { label: 'Failed rolls', value: summary?.failedRollWeight ?? 1 - score, color: '#f1bb6b' },
    { label: 'Turnovers', value: summary?.deadWeight ?? 0, color: '#f18b75' },
    { label: 'Given up', value: summary?.unresolvedWeight ?? 0, color: '#9babb2' },
  ].filter(row => row.value > 1e-12 || row.label === 'Successful');
  const submitName = signedInName || name.trim();
  async function submit() {
    if (submitting || failed || (!seriesMode && !submitName)) return;
    setSubmitting(true);
    try {
      await onSubmit(submitName);
    } finally {
      setSubmitting(false);
    }
  }
  function replay(ids: string[]) {
    setSelection(ids);
    setPanel('Replay');
    replayButton.current?.focus({ preventScroll: true });
  }
  const panels: Panel[] = analysis ? ['Overview', 'Game tree', 'Replay'] : ['Overview', 'Replay'];

  return (
    <div className="modal-backdrop">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className="modal puzzle-result" onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            if (panel !== 'Overview') {
              setPanel('Overview');
              dialogRef.current?.querySelector<HTMLButtonElement>('[data-initial-focus]')?.focus();
            }
          }
        }}>
        <header className="result-heading">
          <div className="result-heading__name">
            <span>{scenario.name}</span>
            <h2 id={titleId} className={title === 'Touchdown!' ? 'submit-modal__visually-hidden' : ''}>{title}</h2>
            {title === 'Touchdown!' && (session?.scorer
              ? <Finish player={session.scorer} />
              : <img className="submit-modal__masthead-art" src={touchdownLockup} alt="" />)}
          </div>
          <div className="result-total">
            <span>Overall score</span>
            <strong>{pct(score)}</strong>
            {personalBest !== undefined && (
              <small>Previous best {pct(personalBest)} · {changeInPoints(score, personalBest)}</small>
            )}
          </div>
        </header>
        <div className="result-panels" role="group" aria-label="Result views">
          {panels.map(view => (
            <button key={view} type="button" aria-pressed={view === panel}
              ref={view === 'Replay' ? replayButton : undefined}
              data-initial-focus={view === 'Overview' ? '' : undefined}
              onClick={() => setPanel(view)}>{view}</button>
          ))}
        </div>
        <div key={panel} className="result-body" tabIndex={0}>
          {panel === 'Overview' && (
            <>
              {isFoul && <p>This is the calculated chance of a casualty. No injury was rolled.</p>}
              {failed && <p>No universe reached the objective. Review your routes or try the puzzle again.</p>}
              <div className="result-bar" aria-hidden="true">
                {results.map(row => <span key={row.label} style={{ flex: row.value, background: row.color }} />)}
              </div>
              <dl className="result-breakdown">
                {results.map(row => (
                  <div key={row.label}>
                    <dt><i style={{ background: row.color }} />{row.label}</dt>
                    <dd>{pct(row.value)}</dd>
                  </div>
                ))}
              </dl>
              {analysis ? <BranchRunSummary analysis={analysis} onReplay={replay} />
                : <p>{routeExplanation(actionLog)}</p>}
            </>
          )}
          {panel === 'Game tree' && analysis && tree && (
            <>
              <button className="result-group" type="button" aria-pressed={grouped} onClick={() => setGrouped(!grouped)}>
                {grouped ? 'Show each universe' : 'Group linked outcomes'}
              </button>
              {grouped ? <BranchTreeGraphic tree={tree} onSelectBranches={replay} />
                : <BranchStrip review branches={analysis.branches} tree={tree}
                    deadWeight={analysis.summary.deadWeight} score={score} onSelect={id => replay([id])} />}
            </>
          )}
          {panel === 'Replay' && (
            <>
              {analysis && branch && (
                <div className="result-selection">
                  <label>Universe
                    <select value={branch.id} onChange={event => setSelection([event.target.value])}>
                      {analysis.branches.map(b => (
                        <option key={b.id} value={b.id}>{b.number} · {b.label} · {b.status === 'conceded' ? 'Given up' : 'Scored'}</option>
                      ))}
                    </select>
                  </label>
                  <p>{branch.path}</p>
                  {selection.length > 1 && <p>{selection.length} linked routes highlighted. Replaying universe {branch.number}.</p>}
                  <b>Score contribution · {pct(branch.status === 'scored' ? branch.weight : 0)}</b>
                </div>
              )}
              <ActionLogDetail replay scenario={scenario} actionLog={log} key={branch?.id ?? scenario.id}
                variant="review" orientation={orientation}
                diagramAside={tree && branch && <BranchReviewGraphic tree={tree}
                  highlightedBranchIds={selection.length ? selection : [branch.id]} />} />
            </>
          )}
        </div>
        <footer className="result-footer">
          {error && <p className="submit-modal__error" role="alert">{error}</p>}
          {seriesMode && !failed && signedInName && (
            <span className="submit-modal__prompt">Submit to public rankings as <b>{signedInName}</b></span>
          )}
          {!seriesMode && !failed && (signedInName ? <small>Submit as <b>{signedInName}</b></small> : (
            <label>Leaderboard alias
              <input className="submit-modal__input" maxLength={32} placeholder="Your public alias"
                value={name} onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') void submit(); }} />
            </label>
          ))}
          <div className="result-actions">
            {(!seriesMode || failed) && <button className="modal__continue-btn" disabled={submitting}
              onClick={onDismiss}>{failed ? 'Exit puzzle' : 'Skip'}</button>}
            {onReviewBoard && <button className="modal__continue-btn" disabled={submitting}
              onClick={onReviewBoard}>Review Board</button>}
            {!failed && onTryAnotherRoute && <button className="modal__continue-btn" disabled={submitting}
              onClick={onTryAnotherRoute}>Try another route</button>}
            {failed ? <button className="modal__roll-btn" onClick={onTryAnotherRoute}>Restart puzzle</button>
              : <button className="modal__roll-btn" disabled={submitting || (!seriesMode && !submitName)} onClick={submit}>
                  {submitting ? 'Saving…' : error ? 'Try Again' : seriesMode ? continueLabel ?? 'Continue' : 'Submit Score'}
                </button>}
          </div>
        </footer>
      </div>
    </div>
  );
}

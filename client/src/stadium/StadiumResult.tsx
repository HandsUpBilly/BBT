import { useId } from 'react';
import { BlockFaceGraphic } from '../BlockDiceGraphic';
import type { BranchStripEntry } from '../branchRun';
import type { RunOutcomeProps } from '../RunOutcomeDialog';
import { useModalFocus } from '../useModalFocus';

export interface ResultView {
  current?: string;
  next?: Pick<BranchStripEntry, 'number' | 'label' | 'outcomes'>;
}

function resultText(result: RunOutcomeProps, current?: string) {
  const name = current ? 'Universe ' + current : 'Universe';
  switch (result.variant) {
    case 'unfinished-branches':
      return {
        title: name + ' scored',
        message: result.remainingBranches === 1
          ? 'One universe left. Finish it to see your final score.'
          : result.remainingBranches + ' universes left to play. Each can improve your score.',
      };
    case 'failed-branch':
      return {
        title: name + ' stalled',
        message: 'This universe can no longer score. Your other results still count. ' +
          (result.remainingBranches === 0 ? 'Review your run next.'
            : result.remainingBranches === 1 ? 'One universe left to play.'
            : result.remainingBranches + ' universes left to play.'),
      };
    case 'failed':
      return {
        title: 'Drive failed',
        message: result.objective === 'injure-by-foul'
          ? 'No legal foul can cause a casualty this turn.'
          : result.objective === 'crowd-surf'
            ? 'No remaining block or blitz can push an opponent into the crowd.'
            : 'Your ball carrier has finished moving and cannot reach the end zone this turn.',
      };
  }
}

function ResultShield({ scored }: { scored: boolean }) {
  return (
    <svg className="result-shield" viewBox="0 0 56 60" fill="none" aria-hidden="true">
      <path d="M28 2 53 10V29Q52 45 28 58Q4 45 3 29V10Z" fill="currentColor" fillOpacity=".11"
        stroke="currentColor" strokeWidth="1.5" />
      <path d="M28 7 48 14V28Q47 41 28 52Q9 41 8 28V14Z" stroke="currentColor" opacity=".45" />
      <path d={scored ? 'm17 29 7 7 15-17' : 'M20 20 36 36M36 20 20 36'}
        stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UniverseOutcome({ branch, caption }: {
  branch: NonNullable<ResultView['next']>;
  caption: string;
}) {
  const roll = branch.outcomes.at(-1);
  return (
    <div className="universe-outcome">
      <div>
        <span className="stadium-result__eyebrow">{caption}</span>
        <strong>{branch.label}</strong>
      </div>
      {roll && (
        <div className="universe-outcome__faces" aria-hidden="true">
          {roll.faces.map(face => <BlockFaceGraphic key={face} face={face} favor={roll.favor} size={32} />)}
        </div>
      )}
    </div>
  );
}

export function StadiumResult({ outcome, view }: { outcome: RunOutcomeProps; view: ResultView }) {
  const titleId = useId();
  const descriptionId = useId();
  const dialog = useModalFocus<HTMLElement>();
  const { title, message } = resultText(outcome, view.current);
  const scored = outcome.variant === 'unfinished-branches';
  const failed = outcome.variant === 'failed';
  const next = failed ? undefined : view.next;

  return (
    <div className="modal-backdrop run-outcome-backdrop">
      <section ref={dialog} className="modal stadium-result" data-result={scored ? 'scored' : 'stalled'}
        role={failed ? 'alertdialog' : 'dialog'} aria-modal="true" tabIndex={-1}
        aria-labelledby={titleId} aria-describedby={descriptionId}
        onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
        <header className="stadium-result__header">
          <ResultShield scored={scored} />
          <div>
            <span className="stadium-result__eyebrow">{failed ? 'Puzzle result' : 'Parallel universes'}</span>
            <h2 id={titleId}>{title}</h2>
          </div>
        </header>
        <div className="stadium-result__body">
          <p id={descriptionId}>{message}</p>
          {next && <UniverseOutcome branch={next} caption={scored ? 'Next outcome' : 'Next · Universe ' + next.number} />}
          <div className="submit-modal__actions">
            {outcome.variant === 'failed' ? (
              <>
                <button type="button" className="modal__roll-btn" onClick={outcome.onRestart}>Restart puzzle</button>
                <button type="button" className="modal__continue-btn" onClick={outcome.onExit}>Exit puzzle</button>
              </>
            ) : outcome.variant === 'failed-branch' ? (
              <button type="button" className="modal__roll-btn" onClick={outcome.onConcede}>
                {outcome.remainingBranches ? 'Give up this universe' : 'Give up and review run'}
              </button>
            ) : (
              <button type="button" className="modal__roll-btn" onClick={outcome.onContinue}>
                {next ? 'Play universe ' + next.number : 'Play next universe'}
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M2 10h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

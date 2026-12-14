import type { BranchStripEntry } from './branchRun';
import { UniverseOutcome } from './stadium/StadiumResult';
import type { GameState } from './types';
import type { TutorialConcept } from './tutorialConcepts';
import { TutorialMiniDiagram } from './TutorialMiniDiagram';
import { useModalFocus } from './useModalFocus';
import './SubmitModal.css';
import './TutorialGuideDialog.css';

interface Props {
  concept: TutorialConcept;
  stadiumBranches?: readonly BranchStripEntry[];
  state: GameState;
  onContinue: () => void;
}

export function ParallelUniversesIntroDialog({ concept, state, stadiumBranches, onContinue }: Props) {
  const ref = useModalFocus<HTMLDivElement>(onContinue);
  if (stadiumBranches?.length) {
    return (
      <div className="modal-backdrop">
        <section ref={ref} className="modal tutorial-guide universe-intro" role="dialog" aria-modal="true"
          aria-labelledby="parallel-universes-intro-title" tabIndex={-1}>
          <p className="tutorial-guide__progress">After the block</p>
          <h2 id="parallel-universes-intro-title" className="modal__title">{concept.title}</h2>
          <p className="tutorial-guide__copy">Each outcome opens a separate board. Scoring on more boards improves your overall chance of success.</p>
          <ul>
            {stadiumBranches.map(branch => (
              <li key={branch.id}>
                <UniverseOutcome branch={branch} caption={'Universe ' + branch.number} />
              </li>
            ))}
          </ul>
          <p className="tutorial-guide__copy">Moves carry across boards until one needs extra rolls or a different route. After scoring, you move to the next open universe. Use Return to revisit the scored board.</p>
          <div className="tutorial-guide__actions">
            <button type="button" className="modal__roll-btn" onClick={onContinue}>Show game tree</button>
          </div>
        </section>
      </div>
    );
  }
  return (
    <div className="modal-backdrop">
      <section ref={ref} className="modal tutorial-guide" role="dialog" aria-modal="true" aria-labelledby="parallel-universes-intro-title" tabIndex={-1}>
        <p className="tutorial-guide__progress">New major concept</p>
        <h2 id="parallel-universes-intro-title" className="modal__title">{concept.title}</h2>
        <TutorialMiniDiagram state={state} hint={concept.hint} />
        <p className="tutorial-guide__copy">{concept.explanation}</p>
        <p className="tutorial-guide__copy"><strong>What happens now:</strong> {concept.suggestion}</p>
        <div className="tutorial-guide__actions">
          <button type="button" className="modal__roll-btn" onClick={onContinue}>Show game tree</button>
        </div>
      </section>
    </div>
  );
}

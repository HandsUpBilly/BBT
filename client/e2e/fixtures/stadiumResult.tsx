// Served by the Playwright Vite dev server only. Render the actual dialog
// without posting a score or depending on a particular puzzle's solution.
import { createRoot } from 'react-dom/client';
import { RunOutcomeDialog } from '../../src/RunOutcomeDialog';

const host = document.body.appendChild(document.createElement('div'));
const root = createRoot(host);
root.render(
  <div className="app app--game app--playbook" data-stadium="overhead" data-motion="off">
    <RunOutcomeDialog variant="unfinished-branches" remainingBranches={1}
      stadium={{ current: '1.1', next: {
        number: '1.2', label: 'Pushed',
        outcomes: [{ label: 'Pushed', faces: ['push'], favor: 'attacker', blockLabel: 'Aldric vs Grukk' }],
      } }}
      onContinue={() => root.unmount()} />
  </div>,
);

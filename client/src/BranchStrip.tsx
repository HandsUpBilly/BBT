import { useEffect, useRef, useState, useCallback, type ReactNode, type CSSProperties } from 'react';
import type { BranchStripEntry, BranchTreeBlockView, BranchTreeStateView } from './branchRun';
import { branchTreeStripGrid } from './branchTreeStrips';
import { BlockFaceGraphic } from './BlockDiceGraphic';
import { ConfirmDialog } from './ConfirmDialog';
import { useModalFocus } from './useModalFocus';
import type { ScoreNotice } from './runNavigation';
import { pct, changeInPoints } from './scoreFormat';
import './BranchStrip.css';

interface Props {
  compact?: boolean;
  notice?: ScoreNotice;
  onDismissNotice?: () => void;
  review?: boolean;
  branches: BranchStripEntry[];
  tree: BranchTreeBlockView | null;
  /** Probability lost to blocks that put the attacker down. */
  deadWeight: number;
  /** The run's honest expected value so far. */
  score: number;
  spotlight?: boolean;
  onDismissSpotlight?: () => void;
  onSelect: (id: string) => void;
  onReset?: (id: string) => void;
  onResetToBranchPoint?: (id: string) => void;
  onConcede?: (id: string) => void;
}

const STATUS_LABEL: Record<BranchTreeStateView['status'], string> = {
  'scored': 'Scored',
  'conceded': 'Given up',
  'needs-attention': 'Needs a plan',
  'authoring': 'Following',
  'continued': 'Branched',
};

/** A fixed outcome card plus the widest reset/rewind/give-up control rail. */
const BRANCH_TRACK_WIDTH = 328;
const BRANCH_TRACK_GAP = 6;

function TreeOverlay({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useModalFocus<HTMLElement>(onClose);
  useEffect(() => {
    // Scroll only the tree. Scrolling every ancestor also moves the phone pitch.
    const list = ref.current?.querySelector<HTMLElement>('.branch-tree-nav__scroll');
    const card = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !card) return;
    const bounds = list.getBoundingClientRect();
    const item = card.getBoundingClientRect();
    list.scrollLeft += item.left - bounds.left - (list.clientWidth - item.width) / 2;
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [ref]);
  return (
    <div className="modal-backdrop universe-overlay">
      <section className="modal universe-map" role="dialog" aria-modal="true" aria-label="Game tree" tabIndex={-1} ref={ref}>
        <div className="universe-map__heading">
          <h2>Game tree</h2>
          <button type="button" onClick={onClose}>Back to pitch</button>
        </div>
        {children}
      </section>
    </div>
  );
}

/** A historical state is complete only when every ending universe below it scored. */
function allDescendantsScored(block: BranchTreeBlockView): boolean {
  return block.states.length > 0 && block.states.every(state =>
    state.nextBlock ? allDescendantsScored(state.nextBlock) : state.status === 'scored');
}

function descendantStateCount(state: BranchTreeStateView): number {
  if (!state.nextBlock) return 0;
  return state.nextBlock.states.reduce(
    (total, child) => total + 1 + descendantStateCount(child),
    0,
  );
}

function StateCard({
  state, onSelect, onReset, onRequestReset, onRequestConcede, review, activeGroup,
}: {
  state: BranchTreeStateView;
  review: boolean;
  activeGroup?: string;
  onSelect: (id: string) => void;
  onReset?: (id: string) => void;
  onRequestReset: (state: BranchTreeStateView) => void;
  onRequestConcede: (state: BranchTreeStateView) => void;
}) {
  const outcome = state.outcomes[state.outcomes.length - 1];
  const descendantsScored = state.status === 'continued'
    && state.nextBlock !== undefined
    && allDescendantsScored(state.nextBlock);
  const linked = state.status === 'authoring' && !state.isViewed && activeGroup && activeGroup === state.lockstepId;
  const statusLabel = descendantsScored ? 'All branches scored'
    : state.status !== 'authoring' ? STATUS_LABEL[state.status]
    : state.isViewed ? 'Playing' : linked ? 'Linked' : 'Open';
  const classes = [
    'branch-chip',
    `branch-chip--${state.status}`,
    descendantsScored ? 'branch-chip--complete' : '',
    state.isViewed ? 'branch-chip--viewed' : '',
    linked ? 'branch-chip--linked' : '',
    !state.isSelectable ? 'branch-chip--historical' : '',
  ].filter(Boolean).join(' ');
  const label = `Universe ${state.number}: ${state.path}; ${pct(state.weight)}; ${statusLabel}`;
  const content = (
    <>
      {outcome && (
        <span className="branch-chip__dice" aria-hidden="true">
          {outcome.faces.map(face => (
            <BlockFaceGraphic
              key={face}
              face={face}
              favor={outcome.favor}
              size={28}
              className="branch-chip__die"
            />
          ))}
        </span>
      )}
      <span className="branch-chip__number" aria-hidden="true">{state.number}</span>
      <span className="branch-chip__weight">{pct(state.weight)}</span>
      <span className="branch-chip__status">{state.status === 'scored' && '✓ '}{statusLabel}</span>
    </>
  );

  return (
    <div className="branch-strip-state__actions">
      {state.isSelectable ? (
        <button
          type="button"
          className={classes}
          aria-current={state.isViewed ? 'true' : undefined}
          aria-label={label}
          onClick={() => onSelect(state.id)}
        >
          {content}
        </button>
      ) : (
        <div className={classes} aria-label={label}>{content}</div>
      )}
      {!review && state.isSelectable && state.canResetActivation && (
        <button
          type="button"
          className="branch-chip__reset"
          title={`Reset the partial move in Universe ${state.number}`}
          aria-label={`Reset partial move in Universe ${state.number}`}
          onClick={() => onReset?.(state.id)}
        >
          Reset move
        </button>
      )}
      {!review && state.canResetBranchPoint && (
        <button
          type="button"
          className="branch-chip__rewind"
          title={`Reset Universe ${state.number} to its branching point`}
          aria-label={`Reset Universe ${state.number} to its branching point`}
          onClick={() => onRequestReset(state)}
        >
          <span aria-hidden="true">↺</span>
        </button>
      )}
      {!review && state.isSelectable && state.status !== 'scored' && state.status !== 'conceded' && (
        <button
          type="button"
          className="branch-chip__concede"
          title={`Give up on "${state.path}"; cost ${pct(state.weight)}`}
          aria-label={`Give up on ${state.path}`}
          onClick={() => onRequestConcede(state)}
        >
          <span aria-hidden="true">⚐</span>
        </button>
      )}
    </div>
  );
}

function treeGridStyle(leafColumns: number): CSSProperties {
  const width = leafColumns * BRANCH_TRACK_WIDTH
    + Math.max(0, leafColumns - 1) * BRANCH_TRACK_GAP;
  return {
    gridTemplateColumns: `repeat(${leafColumns}, ${BRANCH_TRACK_WIDTH}px)`,
    width: `${width}px`,
  };
}

function placementStyle(startColumn: number, columnSpan: number): CSSProperties {
  return { gridColumn: `${startColumn + 1} / span ${columnSpan}` };
}

function placementWidth(columnSpan: number): number {
  return columnSpan * BRANCH_TRACK_WIDTH
    + Math.max(0, columnSpan - 1) * BRANCH_TRACK_GAP;
}

function guideStyle(
  placement: ReturnType<typeof branchTreeStripGrid>['strips'][number]['blocks'][number],
): CSSProperties {
  const firstState = placement.states[0];
  const lastState = placement.states[placement.states.length - 1];
  const columnPitch = BRANCH_TRACK_WIDTH + BRANCH_TRACK_GAP;
  const firstCentre = (firstState.startColumn - placement.startColumn) * columnPitch
    + placementWidth(firstState.columnSpan) / 2;
  const lastCentre = (lastState.startColumn - placement.startColumn) * columnPitch
    + placementWidth(lastState.columnSpan) / 2;
  return {
    ...placementStyle(placement.startColumn, placement.columnSpan),
    '--branch-guide-left': `${firstCentre}px`,
    '--branch-guide-right': `${placementWidth(placement.columnSpan) - lastCentre}px`,
  } as CSSProperties;
}

function blockMatchups(blocks: BranchTreeBlockView[]) {
  return [...new Map(blocks.map(block => [
    `${block.blockLabel}:${block.diceCount}`,
    block,
  ])).values()];
}

function BlockMatchup({ block }: { block: BranchTreeBlockView }) {
  const [attacker, defender] = block.blockLabel.split(' ⚔ ');
  return (
    <div className="branch-strip-row__matchup" aria-label={`${block.blockLabel}, ${block.diceCount} ${block.diceCount === 1 ? 'die' : 'dice'}`}>
      <span className="branch-strip-row__players">
        <strong>{attacker}</strong>
        {defender ? <><small>blocked</small><strong>{defender}</strong></> : null}
      </span>
      <span className="branch-strip-row__dice-count">
        {block.diceCount} {block.diceCount === 1 ? 'die' : 'dice'}
      </span>
    </div>
  );
}

/** One block depth per row, with each Block's immediate outcomes kept compact. */
export function BranchStrip({
  branches, tree, deadWeight, score, spotlight = false, compact = false,
  onDismissSpotlight, notice, onDismissNotice, review = false,
  onSelect, onReset, onResetToBranchPoint, onConcede,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setExpanded(false);
    if (spotlight) onDismissSpotlight?.();
    toggleRef.current?.focus({ preventScroll: true });
  }, [spotlight, onDismissSpotlight]);
  const [hideNeedsAttention, setHideNeedsAttention] = useState(false);
  const [collapseCompleted, setCollapseCompleted] = useState(false);
  const [pendingConcede, setPendingConcede] = useState<BranchTreeStateView | null>(null);
  const [pendingReset, setPendingReset] = useState<BranchTreeStateView | null>(null);

  if (!branches.length || !tree) return null;

  const needsAttention = branches.filter(branch => branch.status === 'needs-attention');
  const completed = branches.filter(branch => branch.status === 'scored');
  const unresolved = branches.filter(branch => branch.status === 'authoring' || branch.status === 'needs-attention');
  const current = branches.find(branch => branch.isViewed);
  const open = review || expanded || spotlight;
  const scored = notice && completed.find(branch => branch.id === notice.id);
  const attention = needsAttention[0];
  const linked = unresolved.filter(b => !b.isViewed && b.lockstepId && b.lockstepId === current?.lockstepId);
  const currentIndex = branches.findIndex(branch => branch.isViewed);
  const next = [...branches.slice(currentIndex + 1), ...branches.slice(0, currentIndex)]
    .find(branch => !branch.isViewed && (branch.status === 'authoring' || branch.status === 'needs-attention'));

  function chooseBoard(id: string) {
    if (!review) {
      close();
    }
    onSelect(id);
  }

  const layout = open && tree
    ? branchTreeStripGrid(tree, state =>
        (!hideNeedsAttention || state.status !== 'needs-attention')
        && (!collapseCompleted || state.status !== 'scored'))
    : null;

  function toggleNeedsAttentionFilter() {
    const willHide = !hideNeedsAttention;
    if (willHide && branches.some(branch => branch.isViewed && branch.status === 'needs-attention')) {
      const fallback = branches.find(branch =>
        branch.status !== 'needs-attention'
        && (!collapseCompleted || branch.status !== 'scored'));
      if (fallback) onSelect(fallback.id);
    }
    setHideNeedsAttention(willHide);
  }

  function toggleCompletedCollapse() {
    const willCollapse = !collapseCompleted;
    if (willCollapse && branches.some(branch => branch.isViewed && branch.status === 'scored')) {
      const fallback = branches.find(branch =>
        branch.status !== 'scored'
        && (!hideNeedsAttention || branch.status !== 'needs-attention'));
      if (fallback) onSelect(fallback.id);
    }
    setCollapseCompleted(willCollapse);
  }

  const content = (
    <>
      {spotlight && (
        <aside className="branch-strip__introduction" aria-labelledby="universe-strip-introduction-title">
          <div>
            <span className="branch-strip__introduction-kicker">{compact ? 'Game tree' : 'Your game tree'}</span>
            <strong id="universe-strip-introduction-title">{compact ? 'Each outcome has its own board.' : 'Each card is a live board created by the Block.'}</strong>
            <p>{compact ? 'Scoring opens the next universe. Use Return to revisit a scored board.'
              : 'Moves carry across linked boards. Scoring opens the next universe. Use Return to revisit a scored board.'}</p>
          </div>
          {onDismissSpotlight && (
            <button type="button" onClick={onDismissSpotlight}>Dismiss</button>
          )}
        </aside>
      )}
      <header className="branch-strip__header">
        <span className="branch-strip__score">
          Overall score <strong>{pct(score)}</strong>
        </span>
        {deadWeight > 0 && (
          <span className="branch-strip__dead" title="Blocks that put your own player down end the drive">
            {pct(deadWeight)} turnovers
          </span>
        )}
        {needsAttention.length > 0 && (
          <span className="branch-strip__alert" role="status">
            {needsAttention.length} {needsAttention.length === 1 ? 'needs' : 'need'} a plan
          </span>
        )}
      </header>

      <div className="branch-tree-nav__toolbar">
        <span>Cards show universe chance. Select a card to {review ? 'replay the route' : 'view its board'}.</span>
        <div className="branch-tree-nav__filters">
          {!review && completed.length > 0 && (
            <button
              type="button"
              className="branch-tree-nav__filter"
              aria-pressed={collapseCompleted}
              onClick={toggleCompletedCollapse}
            >
              {collapseCompleted ? 'Show' : 'Collapse'} completed branches ({completed.length})
            </button>
          )}
          {needsAttention.length > 0 && (
            <button
              type="button"
              className="branch-tree-nav__filter"
              aria-pressed={hideNeedsAttention}
              onClick={toggleNeedsAttentionFilter}
            >
              {hideNeedsAttention ? 'Show' : 'Hide'} branches needing extra actions ({needsAttention.length})
            </button>
          )}
        </div>
      </div>

      <div className="branch-tree-nav__scroll">
        {layout && layout.leafColumns > 0 ? (
          <div className="branch-tree-strips">
            {layout.strips.map((strip, stripIndex) => {
              const gridStyle = treeGridStyle(layout.leafColumns);
              const matchups = blockMatchups(strip.blocks.map(placement => placement.block));
              return (
                <section
                  className="branch-strip-row"
                  key={strip.blockNumber}
                  aria-label={`Block ${strip.blockNumber} states`}
                >
                  <header className="branch-strip-row__label">
                    <strong>Block {strip.blockNumber}</strong>
                    {matchups.map(block => <BlockMatchup key={`${block.blockLabel}:${block.diceCount}`} block={block} />)}
                  </header>
                  <div className="branch-strip-row__content" style={{ width: gridStyle.width }}>
                    {stripIndex > 0 && (
                      <div className="branch-strip-row__guides" style={gridStyle} aria-hidden="true">
                        {strip.blocks.map(placement => (
                          <span
                            className="branch-strip-row__guide"
                            key={`${placement.block.id}-${placement.startColumn}`}
                            style={guideStyle(placement)}
                          />
                        ))}
                      </div>
                    )}
                    <ul className="branch-strip-row__states" style={gridStyle}>
                      {strip.blocks.flatMap(placement => placement.states.map(statePlacement => (
                        <li
                          className="branch-strip-state"
                          key={statePlacement.state.id}
                          style={placementStyle(statePlacement.startColumn, statePlacement.columnSpan)}
                          data-branch-id={statePlacement.state.id}
                          data-column-start={statePlacement.startColumn}
                          data-column-span={statePlacement.columnSpan}
                        >
                          <StateCard
                            state={statePlacement.state}
                            activeGroup={current?.status === 'authoring' ? current.lockstepId : undefined}
                            review={review}
                            onSelect={chooseBoard}
                            onReset={onReset}
                            onRequestReset={setPendingReset}
                            onRequestConcede={setPendingConcede}
                          />
                        </li>
                      )))}
                    </ul>
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <p className="branch-tree-nav__empty">
            {collapseCompleted && completed.length === branches.length
              ? 'All completed branches are collapsed.'
              : 'All filtered branches are hidden.'}
          </p>
        )}
      </div>

      {!review && (!compact && current || unresolved.length > 0) && (
        <p className="branch-strip__hint">
          {!compact && current && (
            <strong aria-live="polite" aria-atomic="true">
              {current.status === 'scored' || current.status === 'conceded' ? 'Viewing' : 'Playing'} universe {current.number} ({currentIndex + 1} of {branches.length})
            </strong>
          )}
          {unresolved.length > 0 && ' Resolve every universe. Score or give it up.'}
        </p>
      )}
    </>
  );

  if (review) return <section className="universe-review">{content}</section>;

  return (
    <>
      <section className="branch-strip" aria-label="Parallel Universes">
        <div className="universe-switch">
          <button type="button" ref={toggleRef} aria-expanded={open} aria-haspopup="dialog"
            onClick={() => setExpanded(true)}>Game tree</button>
          <div className="universe-current" aria-live="polite" aria-atomic="true" title="Universe chance includes the rolls to reach this board.">
            <strong>Universe {current?.number}</strong>
            <span>{current?.status === 'scored' ? 'Scored' : current?.status === 'conceded' ? 'Given up'
              : current?.label} · {pct(current?.weight ?? 0)}</span>
          </div>
          <div className="universe-progress" title="Overall score from completed universes. Open universes can improve it.">
            <b>{completed.length || !unresolved.length ? pct(score) + ' overall' : 'No score yet'}</b>
            <span>{needsAttention.length ? needsAttention.length + (needsAttention.length === 1 ? ' needs a plan' : ' need a plan') : completed.length + ' scored'} · {unresolved.length} open</span>
          </div>
          <div className="universe-update" role="status" aria-atomic="true">
            {scored && notice ? (
              <>
                <span title={`Overall score changed from ${pct(notice.before)} to ${pct(notice.after)}. Changes are in percentage points.`}>
                  {notice.count > 1 ? notice.count + ' scored' : 'Universe ' + scored.number + ' scored'} · {changeInPoints(notice.after, notice.before)}
                </span>
                {!scored.isViewed && <button type="button" onClick={() => chooseBoard(scored.id)}>Return to {scored.number}</button>}
                <button type="button" aria-label="Dismiss score update" onClick={onDismissNotice}>×</button>
              </>
            ) : attention ? (
              <button type="button" onClick={() => chooseBoard(attention.id)}>
                {attention.number} needs a plan · {attention.attentionReason ?? 'Choose a route.'}
              </button>
            ) : linked.length > 0 ? (
              <span>{linked.length + 1} linked universes · Moves carry across while the rolls match.</span>
            ) : <span>{current?.status === 'scored' || current?.status === 'conceded'
              ? 'Reviewing board' : 'Playing this universe only'}</span>}
          </div>
          {next && <button type="button" className="universe-next" aria-label={'Next open universe ' + next.number}
            onClick={() => chooseBoard(next.id)}>Next {next.number} →</button>}
        </div>
        {open && !pendingConcede && !pendingReset && (
          <TreeOverlay onClose={close}>{content}</TreeOverlay>
        )}
      </section>
      {pendingConcede && (
        <ConfirmDialog
          title={`Give up on Universe ${pendingConcede.number}?`}
          message={`This removes its ${pct(pendingConcede.weight)} chance from your scoring plan.`}
          confirmLabel="Give Up"
          destructive
          onCancel={() => setPendingConcede(null)}
          onConfirm={() => {
            onConcede?.(pendingConcede.id);
            setPendingConcede(null);
            close();
          }}
        />
      )}
      {pendingReset && (
        <ConfirmDialog
          title={`Reset Universe ${pendingReset.number}?`}
          message={descendantStateCount(pendingReset) > 0
            ? `This returns the branch to its branching point and removes ${descendantStateCount(pendingReset)} child ${descendantStateCount(pendingReset) === 1 ? 'branch' : 'branches'}.`
            : 'This discards all play in this universe and returns it to its branching point.'}
          confirmLabel="Reset Branch"
          destructive
          onCancel={() => setPendingReset(null)}
          onConfirm={() => {
            onResetToBranchPoint?.(pendingReset.id);
            setPendingReset(null);
            close();
          }}
        />
      )}
    </>
  );
}

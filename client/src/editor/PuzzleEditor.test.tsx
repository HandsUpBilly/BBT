import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Scenario, SeriesDefinition } from '../types';
import { PuzzleEditor } from './PuzzleEditor';

const savedScenario: Scenario = {
  id: 'scenario-001',
  name: 'Saved Puzzle',
  description: 'The saved description.',
  activeTeam: 'human',
  objective: 'touchdown',
  freePlay: false,
  published: true,
  ballPosition: null,
  pieces: [{
    id: 'human-1',
    team: 'human',
    role: 'lineman',
    name: 'Aldric',
    ma: 6,
    st: 3,
    ag: 3,
    pa: 4,
    av: 8,
    skills: [],
    position: { col: 7, row: 7 },
    hasBall: true,
  }],
};

const unassignedSeries: SeriesDefinition[] = [{
  id: 'empty',
  name: 'Empty Draft',
  description: '',
  scenarioIds: [],
  published: false,
  teams: ['human', 'orc'],
  order: 0,
}];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderEditor(scenarios: Scenario[] = [savedScenario], series?: SeriesDefinition[], local = false) {
  const initialData = {
    scenarios,
    revisions: { 'scenarios/scenario-001': 1, 'series/default': 1 },
    publishedRevisions: local ? undefined : { 'scenarios/scenario-001': 1, 'series/default': 1 },
    pendingPublish: { scenarios: [], series: [] },
    series: series ?? [{
      id: 'default',
      name: 'Tutorial',
      description: '',
      scenarioIds: scenarios.filter(scenario => scenario.published !== false).map(scenario => scenario.id),
      teams: ['human', 'orc'],
      order: 0,
    }],
  };
  const fetchMock = vi.fn().mockImplementation((url: unknown, options?: RequestInit) => Promise.resolve({
    ok: true,
    json: async () => url === '/api/editor/content-publish'
      ? { publishedRevision: 2, public: true }
      : options?.method === 'PUT'
        ? { ...JSON.parse(String(options.body)), revision: 2 }
        : initialData,
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(
    <PuzzleEditor
      onBack={vi.fn()}
      onPlay={vi.fn()}
      onReport={vi.fn()}
      previewScenario={null}
      idToken="admin-token"
    />,
  );
  return fetchMock;
}

function openCreatorTool(name: RegExp) {
  fireEvent.click(screen.getByRole('tab', { name }));
}

describe('PuzzleEditor unsaved changes', { timeout: 15_000 }, () => {
  it('hides the Netlify-only history, publish and export controls on Express', async () => {
    renderEditor([savedScenario], undefined, true);
    await screen.findByDisplayValue('Saved Puzzle');
    expect(screen.getByRole('button', { name: 'Save Puzzle' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /View History|Publish Draft|Review Live Changes/ })).toBeNull();
  });

  it('shows history on the selected puzzle and protects unsaved edits during restore', async () => {
    const fetchMock = renderEditor();
    const name = await screen.findByDisplayValue('Saved Puzzle');
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({
      revision: 1, changes: [{ revision: 1, at: '2026-12-10T12:00:00Z', actor: 'editor' }],
    }) });
    fireEvent.click(screen.getByRole('button', { name: 'View History' }));
    const dialog = await screen.findByRole('dialog', { name: 'Puzzle revision history' });
    const restore = within(dialog).getByRole('button', { name: 'Restore' }) as HTMLButtonElement;
    expect(restore.disabled).toBe(false);
    fireEvent.change(name, { target: { value: 'Unsaved edits' } });
    expect(restore.disabled).toBe(true);
    fireEvent.click(restore);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close History' }));
    expect(screen.queryByRole('dialog', { name: 'Puzzle revision history' })).toBeNull();
  });

  it('keeps a non-functional Side missions placeholder visible for future authoring', async () => {
    renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    expect(screen.getByRole('heading', { name: 'Side missions' })).toBeTruthy();
    expect(screen.getByText('Touchdown after throwing a team-mate')).toBeTruthy();
    expect(screen.getByText('Complete at least one Jump')).toBeTruthy();
    expect(screen.getByText(/not saved or scored yet/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add side mission' })).toHaveProperty('disabled', true);
  });

  it('enables every player-menu action by default and saves an edited action list', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    for (const action of ['Move', 'Hand-off', 'Pass', 'Block', 'Blitz']) {
      expect(screen.getByLabelText(`Enable ${action}`)).toHaveProperty('checked', true);
    }
    fireEvent.click(screen.getByLabelText('Enable Pass'));
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/editor/scenarios/scenario-001', expect.objectContaining({ method: 'PUT' })));
    const save = fetchMock.mock.calls.find((call: unknown[]) => (call[1] as RequestInit | undefined)?.method === 'PUT');
    expect(JSON.parse(String((save?.[1] as RequestInit).body)).enabledActions).not.toContain('pass');
  });

  it('keeps a saved draft private until the author explicitly publishes it', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    fireEvent.change(screen.getByDisplayValue('The saved description.'), {
      target: { value: 'New draft description' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/editor/scenarios/scenario-001', expect.objectContaining({ method: 'PUT' })));
    expect(fetchMock.mock.calls.some(call => call[0] === '/api/editor/content-publish')).toBe(false);
    const publishButton = screen.getByRole('button', { name: 'Publish Draft' });
    await waitFor(() => expect((publishButton as HTMLButtonElement).disabled).toBe(false));

    fireEvent.click(publishButton);
    expect(screen.getByText(/Players will see the current saved draft/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Publish Draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/editor/content-publish', expect.objectContaining({ method: 'POST' })));
    const req = fetchMock.mock.calls.find(call => call[0] === '/api/editor/content-publish');
    expect(JSON.parse(String(req?.[1]?.body))).toMatchObject({
      kind: 'scenarios', id: 'scenario-001', expectedRevision: 2,
      expectedPublishedRevision: 1,
    });
  });

  it('marks admin-only puzzles and series in their libraries', async () => {
    const adminPuzzle = { ...savedScenario, published: false, adminEnabled: true };
    const adminSeries: SeriesDefinition = {
      id: 'admin-series', name: 'Admin Series', description: '', scenarioIds: [adminPuzzle.id],
      published: false, adminEnabled: true, teams: ['human', 'orc'], order: 0,
    };
    renderEditor([adminPuzzle], [adminSeries]);
    await screen.findByDisplayValue('Saved Puzzle');

    expect(screen.getByText('Admin only')).toBeTruthy();
    openCreatorTool(/^Series Creator$/);
    expect(screen.getByText('Admin only')).toBeTruthy();
  });

  it('chooses the two involved teams and limits team controls to that pairing', async () => {
    renderEditor([savedScenario], unassignedSeries);
    await screen.findByDisplayValue('Saved Puzzle');

    const firstTeam = screen.getByLabelText('Team 1 roster') as HTMLSelectElement;
    const secondTeam = screen.getByLabelText('Team 2 roster') as HTMLSelectElement;
    const activeTeam = screen.getByLabelText('Active team') as HTMLSelectElement;

    expect(firstTeam.value).toBe('human');
    expect(secondTeam.value).toBe('orc');
    expect(Array.from(activeTeam.options).map(option => option.value)).toEqual(['human', 'orc']);

    fireEvent.change(firstTeam, { target: { value: 'orc' } });
    expect(firstTeam.value).toBe('orc');
    expect(secondTeam.value).toBe('human');
  });

  it('offers Black Orc and Imperial Nobility rosters and scopes the palette to them', async () => {
    renderEditor([savedScenario], unassignedSeries);
    await screen.findByDisplayValue('Saved Puzzle');

    fireEvent.change(screen.getByLabelText('Team 1 roster'), { target: { value: 'black-orc' } });
    fireEvent.change(screen.getByLabelText('Team 2 roster'), { target: { value: 'imperial-nobility' } });

    const activeTeam = screen.getByLabelText('Active team') as HTMLSelectElement;
    expect(Array.from(activeTeam.options).map(option => option.value)).toEqual(['black-orc', 'imperial-nobility']);
    expect(screen.getByRole('heading', { name: 'Black Orcs' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Imperial Nobility' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Goblin Bruiser/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Noble Blitzer/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Human Catcher/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Orc Blitzer/ })).toBeNull();
  });

  it('inherits first and second team from the puzzle\'s selected series', async () => {
    const assignedScenario: Scenario = {
      ...savedScenario,
      activeTeam: 'black-orc',
      teams: ['human', 'orc'],
      pieces: [{
        ...savedScenario.pieces[0],
        id: 'bruiser-1',
        team: 'black-orc',
        role: 'goblin',
        name: 'Snik Ratfinger',
        st: 2,
        av: 7,
      }],
    };
    const fetchMock = renderEditor([assignedScenario], [{
      id: 'new-league',
      name: 'New League',
      description: '',
      scenarioIds: [assignedScenario.id],
      teams: ['black-orc', 'imperial-nobility'],
      order: 0,
    }]);
    await screen.findByDisplayValue('Saved Puzzle');

    const firstTeam = screen.getByLabelText('Team 1 roster') as HTMLSelectElement;
    const secondTeam = screen.getByLabelText('Team 2 roster') as HTMLSelectElement;
    expect(firstTeam.value).toBe('black-orc');
    expect(secondTeam.value).toBe('imperial-nobility');
    expect(firstTeam.disabled).toBe(true);
    expect(secondTeam.disabled).toBe(true);
    expect(screen.getByText(/Matchup inherited from/).textContent).toContain('New League');

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Series Matchup' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const request = fetchMock.mock.calls[1][1] as RequestInit;
    expect(JSON.parse(String(request.body)).teams).toEqual(['black-orc', 'imperial-nobility']);
  });

  it('adds and removes applicable implemented career skills while keeping future skills unavailable', async () => {
    renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');
    fireEvent.click(screen.getByRole('button', { name: /Column 7, row 7:/ }));

    const block = screen.getByRole('button', { name: 'Block' });
    const fend = screen.getByRole('button', { name: 'Fend' });
    expect((fend as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(block);
    expect(block.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(block);
    expect(block.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows BB2025 roster usage and blocks excess positional players', async () => {
    const threeBlitzers: Scenario = {
      ...savedScenario,
      pieces: [0, 1, 2].map(index => ({
        ...savedScenario.pieces[0],
        id: `human-blitzer-${index}`,
        role: 'blitzer',
        position: { col: 5 + index, row: 7 },
        hasBall: index === 0,
      })),
    };
    renderEditor([threeBlitzers]);
    await screen.findByDisplayValue('Saved Puzzle');

    const blitzer = screen.getByRole('button', { name: /Human Blitzer/ }) as HTMLButtonElement;
    expect(blitzer.disabled).toBe(true);
    expect(screen.getByText(/3\/2 · MA 7/)).toBeTruthy();
    openCreatorTool(/^Review/);
    expect(screen.getByText('Human roster allows at most 2 Human Blitzers (currently 3)')).toBeTruthy();
  });

  it('can discard edits and restore the last saved draft without an API write', async () => {
    const fetchMock = renderEditor();

    const nameInput = await screen.findByDisplayValue('Saved Puzzle');
    openCreatorTool(/^Review/);
    const discard = screen.getByRole('button', { name: 'Discard Unsaved Changes' });
    expect((discard as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(nameInput, { target: { value: 'Unpublished Rewrite' } });
    expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
    expect((discard as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(discard);
    expect(screen.getByRole('heading', { name: 'Discard unsaved changes?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));

    await waitFor(() => expect(screen.getByDisplayValue('Saved Puzzle')).toBeTruthy());
    expect(screen.queryByText(/Unsaved changes/)).toBeNull();
    expect((discard as HTMLButtonElement).disabled).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clears a never-saved puzzle back to a blank draft', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    const nameInput = screen.getByDisplayValue('New Puzzle');
    fireEvent.change(nameInput, { target: { value: 'Abandoned Draft' } });
    openCreatorTool(/^Review/);
    fireEvent.click(screen.getByRole('button', { name: 'Discard Unsaved Changes' }));

    expect(screen.getByText(/Clear the unsaved puzzle "Abandoned Draft"/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));

    await waitFor(() => expect(screen.getByDisplayValue('New Puzzle')).toBeTruthy());
    expect(screen.getByText('Discarded the unsaved puzzle draft.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('finds puzzles by name and filters the list by publishing state', async () => {
    const disabledScenario: Scenario = {
      ...savedScenario,
      id: 'scenario-002',
      name: 'Disabled Puzzle',
      published: false,
    };
    renderEditor([savedScenario, disabledScenario]);
    await screen.findByDisplayValue('Saved Puzzle');

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find puzzle' }), { target: { value: 'disabled' } });
    expect(screen.getByText('Disabled Puzzle')).toBeTruthy();
    expect(screen.queryByText('Saved Puzzle')).toBeNull();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Find puzzle' }), { target: { value: '' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter puzzles' }), { target: { value: 'enabled' } });
    expect(screen.getByText('Saved Puzzle')).toBeTruthy();
    expect(screen.queryByText('Disabled Puzzle')).toBeNull();
  });

  it('opens the player inspector when a placed player is selected', async () => {
    renderEditor();
    const playerSquare = await screen.findByRole('button', { name: /Column 7, row 7: Aldric/ });

    fireEvent.click(playerSquare);

    expect(screen.getByRole('tab', { name: /^Player$/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByDisplayValue('Aldric')).toBeTruthy();
  });

  it('keeps puzzle metadata here while series membership belongs to the Series Creator', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    expect((screen.getByRole('combobox', { name: 'Objective' }) as HTMLSelectElement).value).toBe('touchdown');
    expect(screen.queryByRole('combobox', { name: 'Series' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Enabled for everyone' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Enabled for admins' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Also enabled for Free Play' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/editor/scenarios/scenario-001', expect.objectContaining({ method: 'PUT' })));
    const scenarioCall = fetchMock.mock.calls.find(([url]) => url === '/api/editor/scenarios/scenario-001');
    expect(JSON.parse(String(scenarioCall?.[1]?.body))).toMatchObject({
      objective: 'touchdown', freePlay: true, published: false, adminEnabled: true,
    });
  });

  it('saves crowd surf as the puzzle objective', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');

    fireEvent.change(screen.getByRole('combobox', { name: 'Objective' }), {
      target: { value: 'crowd-surf' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/editor/scenarios/scenario-001', expect.objectContaining({ method: 'PUT' })));
    const scenarioCall = fetchMock.mock.calls.find(([url]) => url === '/api/editor/scenarios/scenario-001');
    expect(JSON.parse(String(scenarioCall?.[1]?.body))).toMatchObject({ objective: 'crowd-surf' });
  });

  it('shows puzzles owned by another series but does not let them be added again', async () => {
    const secondScenario = { ...savedScenario, id: 'scenario-002', name: 'Already Owned' };
    renderEditor([savedScenario, secondScenario], [
      { id: 'default', name: 'Tutorial', description: '', scenarioIds: ['scenario-001'], published: true, teams: ['human', 'orc'], order: 0 },
      { id: 'advanced', name: 'Advanced', description: '', scenarioIds: ['scenario-002'], published: true, teams: ['human', 'orc'], order: 1 },
    ]);
    await screen.findByDisplayValue('Saved Puzzle');
    openCreatorTool(/^Series Creator$/);

    expect(screen.getByText(/Series membership and play order are managed here/)).toBeTruthy();
    const ownedOption = screen.getByRole('option', { name: 'Already Owned — already in Advanced' }) as HTMLOptionElement;
    expect(ownedOption.disabled).toBe(true);
  });

  it('prevents a series save while an assigned puzzle has an illegal roster', async () => {
    const twoTrolls: Scenario = {
      ...savedScenario,
      id: 'two-trolls',
      name: 'Two Troll Trouble',
      pieces: [0, 1].map(index => ({
        ...savedScenario.pieces[0],
        id: `orc-troll-${index}`,
        team: 'orc',
        role: 'troll',
        position: { col: 6 + index, row: 7 },
        hasBall: index === 0,
      })),
      activeTeam: 'orc',
    };
    renderEditor([twoTrolls], [
      { id: 'league', name: 'League', description: '', scenarioIds: ['two-trolls'], published: true, teams: ['human', 'orc'], order: 0 },
    ]);
    await screen.findByDisplayValue('Two Troll Trouble');
    openCreatorTool(/^Series Creator$/);

    expect(screen.getByText('Two Troll Trouble: Orc roster allows at most 1 Troll (currently 2)')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Save Draft' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('saves title, description, and an uploaded chooser logo in the distinct Series Creator', async () => {
    const fetchMock = renderEditor();
    await screen.findByDisplayValue('Saved Puzzle');
    openCreatorTool(/^Series Creator$/);

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Orc Academy' } });
    fireEvent.change(screen.getByLabelText('Series label'), { target: { value: 'League' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'A new six-drill course.' } });
    const uploadedLogo = 'data:image/webp;base64,YWJj';
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 300, height: 200, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(uploadedLogo);
    fireEvent.change(screen.getByLabelText('Choose series logo file'), {
      target: { files: [new File(['image'], 'logo.png', { type: 'image/png' })] },
    });
    await screen.findByRole('img', { name: 'Series logo preview' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Enabled for everyone' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Enabled for admins' }));

    fireEvent.click(screen.getByRole('button', { name: 'Save Draft' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/editor/series/default', expect.objectContaining({ method: 'PUT' })));
    const [, options] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as [string, RequestInit];
    expect(JSON.parse(String(options.body))).toMatchObject({
      name: 'Orc Academy',
      label: 'League',
      description: 'A new six-drill course.',
      logo: uploadedLogo,
      published: false,
      adminEnabled: true,
    });
    expect(screen.queryByRole('button', { name: /Publish Drafts/i })).toBeNull();
  });
});

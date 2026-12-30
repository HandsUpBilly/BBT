import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { ProgressData } from './api';
import type { LeaderboardEntry, Scenario, SeriesDefinition, SeriesLeaderboardEntry } from './types';
import { BrandLogo } from './BrandLogo';
import { seriesLogoSource } from './seriesLogo';
import { teamAccentRgb, teamPluralLabel } from './teamPresentation';
import { matchDescription, puzzleObjectiveText } from './objectiveCopy';
import { UI_COPY } from './uiCopy';
import type { Presentation } from './stadium/usePresentation';
import { Formation, StadiumHero } from './stadium/StadiumHome';
import './ScenarioSelect.css';

const LOCAL_SCORE_KEY = 'bbt.localScores.v1';
const SERIES_SCORE_KEY = 'series';

type LocalScoreMap = Record<string, string[]>;
type PlayView = 'series' | 'individual';
type FreePlayFilter = 'all' | 'series' | 'specials';

const FREE_PLAY_FILTERS: Array<{ value: FreePlayFilter; label: string }> = [
  { value: 'all', label: UI_COPY.landing.allMatchesFilter },
  { value: 'series', label: UI_COPY.landing.seriesFilter },
  { value: 'specials', label: UI_COPY.landing.specialsFilter },
];

function isAdminOnly(item: { published?: boolean; adminEnabled?: boolean }): boolean {
  return item.published === false && item.adminEnabled === true;
}

interface ScenarioProgress {
  played: boolean;
  bestPercent: number | null;
  rank: number | null;
  entries: number;
}

export interface PickerSelection {
  view: PlayView;
  filter: FreePlayFilter;
}

interface Props {
  selection?: PickerSelection;
  onSelectionChange?: (value: PickerSelection) => void;
  display?: Presentation;
  scenarios: Scenario[];
  series: SeriesDefinition[] | SeriesDefinition;
  onPlay: (scenario: Scenario) => void;
  onLeaderboard: (scenario: Scenario) => void;
  onStartSeries: (series: SeriesDefinition) => void;
  onSeriesLeaderboard: (series: SeriesDefinition) => void;
  onAdmin: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onAbout: () => void;
  /** Fetched once by App in a single request; undefined while it is in flight. */
  progress?: ProgressData;
  userId?: string;
  isAdmin: boolean;
  userMenu: ReactNode;
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function readLocalScores(): LocalScoreMap {
  try {
    const raw = window.localStorage.getItem(LOCAL_SCORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? parsed as LocalScoreMap : {};
  } catch {
    return {};
  }
}

function progressFromEntries(
  entries: LeaderboardEntry[] | SeriesLeaderboardEntry[],
  localIds: string[] = [],
  userId?: string,
): ScenarioProgress {
  const localIdSet = new Set(localIds);
  let bestPercent: number | null = null;
  let bestRank: number | null = null;

  entries.forEach((entry, index) => {
    if (!localIdSet.has(entry.id) && (!userId || entry.userId !== userId)) return;
    if (bestPercent === null || entry.probability > bestPercent) {
      bestPercent = entry.probability;
      bestRank = index + 1;
    }
  });

  return {
    played: bestPercent !== null,
    bestPercent,
    rank: bestRank,
    entries: entries.length,
  };
}

function formatProgress(progress?: ScenarioProgress): string {
  if (!progress) return UI_COPY.landing.checkingHistory;
  if (!progress.played) {
    return progress.entries > 0
      ? UI_COPY.landing.notPlayedRanked(progress.entries)
      : UI_COPY.landing.notPlayed;
  }
  // Rank is only meaningful while the entry is inside the returned top slice.
  // Outside it we still know the player's own best, so show that alone rather
  // than an invented position.
  return progress.rank === null
    ? UI_COPY.landing.best(pct(progress.bestPercent ?? 0))
    : UI_COPY.landing.bestRank(pct(progress.bestPercent ?? 0), progress.rank);
}

export function ScenarioSelect({
  display,
  selection,
  onSelectionChange,
  scenarios,
  series,
  onPlay,
  onLeaderboard,
  onStartSeries,
  onSeriesLeaderboard,
  onAdmin,
  onHelp,
  onSettings,
  onAbout,
  progress,
  userId,
  isAdmin,
  userMenu,
}: Props) {
  const [localSelection, setLocalSelection] = useState<PickerSelection>({ view: 'series', filter: 'all' });
  const { view: playView, filter: freePlayFilter } = selection ?? localSelection;
  const changeSelection = onSelectionChange ?? setLocalSelection;
  const seriesList = useMemo(() => Array.isArray(series) ? series : [series], [series]);

  // Read storage once per mount, not on every render — as a plain call this was
  // a fresh object identity each time, which defeated both memos below.
  const localScores = useMemo(() => readLocalScores(), []);

  const scenarioProgress = useMemo(() => {
    const leaderboards: Record<string, LeaderboardEntry[]> = progress?.scenarios ?? {};
    return Object.fromEntries(
      scenarios.map(scenario => [
        scenario.id,
        progressFromEntries(leaderboards[scenario.id] ?? [], localScores[scenario.id], userId),
      ]),
    ) as Record<string, ScenarioProgress>;
  }, [scenarios, progress, localScores, userId]);

  const seriesProgress = useMemo(() => {
    const seriesLeaderboard: SeriesLeaderboardEntry[] = progress?.series ?? [];
    return progressFromEntries(seriesLeaderboard, localScores[SERIES_SCORE_KEY], userId);
  }, [progress, localScores, userId]);

  const freePlayScenarios = useMemo(
    () => scenarios.filter(scenario => scenario.freePlay),
    [scenarios],
  );

  const seriesScenarioIds = useMemo(() => new Set(seriesList.flatMap(item => item.scenarioIds)), [seriesList]);
  const visibleFreePlayScenarios = freePlayScenarios.filter(scenario => freePlayFilter === 'all'
    || (freePlayFilter === 'series' && seriesScenarioIds.has(scenario.id))
    || (freePlayFilter === 'specials' && !seriesScenarioIds.has(scenario.id)));

  return (
    <div className="scenario-select">
      <header className="scenario-select__topbar">
        <BrandLogo variant="wordmark" className="scenario-select__wordmark" decorative />
        <nav className="scenario-select__utility-nav" aria-label={UI_COPY.landing.utilityNavLabel}>
          {isAdmin && (
            <button type="button" onClick={onAdmin}>{UI_COPY.landing.puzzleCreatorTab}</button>
          )}
          <button type="button" onClick={onHelp}>{UI_COPY.landing.help}</button>
          <button type="button" onClick={onSettings}>{UI_COPY.landing.settings}</button>
          <button type="button" onClick={onAbout}>{UI_COPY.landing.about}</button>
        </nav>
        <div className="scenario-select__controls">
          {userMenu}
        </div>
      </header>

      {display?.stadium ? (
        <StadiumHero series={seriesList} onStart={onStartSeries} onHelp={onHelp} />
      ) : (
      <div className="scenario-select__header">
        <h1 className="scenario-select__title">Turn 16</h1>
        <div className="scenario-select__brand">
          <div className="scenario-select__hero-copy">
            <p className="scenario-select__hero-title">{UI_COPY.landing.heroTitle}</p>
            <p className="scenario-select__subtitle">{UI_COPY.landing.heroPrompt}</p>
          </div>
        </div>
      </div>

      )}

      <div className="play-switch" role="tablist" aria-label={UI_COPY.landing.playModeLabel}>
        <button
          className={`play-switch__tab${playView === 'series' ? ' play-switch__tab--active' : ''}`}
          type="button"
          role="tab"
          aria-selected={playView === 'series'}
          onClick={() => changeSelection({ view: 'series', filter: freePlayFilter })}
        >
          {UI_COPY.landing.seriesTab}
        </button>
        <button
          className={`play-switch__tab${playView === 'individual' ? ' play-switch__tab--active' : ''}`}
          type="button"
          role="tab"
          aria-selected={playView === 'individual'}
          onClick={() => changeSelection({ view: 'individual', filter: freePlayFilter })}
        >
          {UI_COPY.landing.singlePlaysTab}
        </button>
      </div>

      {playView === 'series' ? (
        <section className="play-section">
          {seriesList.map((item, index) => {
            const logoSource = seriesLogoSource(item.logo);
            const tutorial = item.label?.trim().toLowerCase() === 'tutorial';
            const [firstTeam, secondTeam] = item.teams ?? ['human', 'orc'];
            const seriesColourStyle = {
              '--series-team-a-rgb': teamAccentRgb(firstTeam),
              '--series-team-b-rgb': teamAccentRgb(secondTeam),
            } as CSSProperties;
            return (
              <div className="series-row" data-tutorial={tutorial || undefined} key={item.id} style={seriesColourStyle}>
                <div className="series-row__logo">
                  <span className="series-row__crest">
                    {logoSource ? <img src={logoSource} alt={item.name + ' logo'} /> : (
                      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
                        <path d="M50 5 89 19V51Q87 78 50 95Q13 78 11 51V19Z" fill="#163736" stroke="#eabd6c" strokeWidth="4"/>
                        <path d="M35 32H22Q22 52 40 52M65 32H78Q78 52 60 52M50 56V71M37 72H63" fill="none" stroke="#ebbf70" strokeWidth="5"/>
                        <path d="M31 25H69Q69 58 50 61Q31 58 31 25" fill="#f2cb80"/>
                        <path d="M50 31V55Q62 51 63 31" fill="#af743b"/>
                      </svg>
                    )}
                  </span>
                  {display?.stadium && <span className="series-row__count">
                    {item.scenarioIds.length} {tutorial ? 'drills' : item.scenarioIds.length === 1 ? 'puzzle' : 'puzzles'}
                  </span>}
                </div>
                <div className="series-row__body">
                  <div className="series-row__eyebrow">
                    <span>{String(index + 1).padStart(2, '0')} {item.label ?? 'Series'}</span>
                    {isAdmin && isAdminOnly(item) ? <span className="scenario-select__admin-only-tag">Admin only</span> : null}
                  </div>
                  {tutorial && <strong className="learn-banner">Start here · Learn to play</strong>}
                  <h2 className="series-row__title">{item.name}</h2>
                  <p className="series-row__desc">{item.description}</p>
                  <div className="series-row__matchup">{(item.teams ?? ['human', 'orc']).map(teamPluralLabel).join(' vs ')}</div>
                  <div className="series-row__meta">{display?.stadium
                    ? progress
                      ? item.scenarioIds.filter(id => scenarioProgress[id]?.played).length + ' / ' + item.scenarioIds.length + ' played'
                      : UI_COPY.landing.checkingHistory
                    : formatProgress(seriesProgress)}</div>
                </div>
                <div className="series-row__actions">
                  <button className="btn btn--primary" aria-description={item.name} onClick={() => onStartSeries(item)}>
                    {UI_COPY.landing.play}
                  </button>
                  <button className="btn btn--secondary" aria-description={item.name} onClick={() => onSeriesLeaderboard(item)}>
                    {UI_COPY.landing.rankings}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="play-section">
          <div className="challenge-section__header">
            <div>
              <h2 className="challenge-section__title">{UI_COPY.landing.singlePlaysHeading}</h2>
              <p className="challenge-section__subtitle">{UI_COPY.landing.singlePlaysPrompt}</p>
            </div>
            {display?.stadium && (
              <span className="challenge-count" role="status">
                {visibleFreePlayScenarios.length} {visibleFreePlayScenarios.length === 1 ? 'match' : 'matches'}
              </span>
            )}
          </div>

          <div
            className="challenge-filter"
            role="group"
            aria-label={UI_COPY.landing.freePlayFilterLabel}
          >
            {FREE_PLAY_FILTERS.map(filter => (
              <button
                key={filter.value}
                type="button"
                className={`challenge-filter__button${freePlayFilter === filter.value ? ' challenge-filter__button--active' : ''}`}
                aria-pressed={freePlayFilter === filter.value}
                onClick={() => changeSelection({ view: playView, filter: filter.value })}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="challenge-tile-grid">
            {visibleFreePlayScenarios.map((s, index) => {
              const owningSeries = seriesList.find(item => item.scenarioIds.includes(s.id));
              const isTutorial = owningSeries?.label?.trim().toLocaleLowerCase() === 'tutorial';
              return (
                <div key={s.id} className="challenge-tile">
                  {display?.stadium && <Formation scenario={s} onPlay={() => onPlay(s)} />}
                  <div className="challenge-tile__header">
                    <div className="challenge-tile__badges">
                      {owningSeries ? (
                        <div className="challenge-tile__origin">
                          {isTutorial ? UI_COPY.landing.tutorialOrigin : UI_COPY.landing.seriesOrigin(owningSeries.name)}
                        </div>
                      ) : null}
                      {isAdmin && isAdminOnly(s) ? <span className="scenario-select__admin-only-tag">Admin only</span> : null}
                    </div>
                    <div className="challenge-tile__index" aria-hidden="true">
                      {UI_COPY.landing.playPrefix} {String(index + 1).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="challenge-tile__body">
                    <div className="challenge-tile__name">{s.name}</div>
                    {isTutorial ? <div className="challenge-tile__context">{UI_COPY.landing.tutorialFinalPuzzle}</div> : null}
                    <div><strong>Objective</strong> · {puzzleObjectiveText(s.objective)}</div>
                    <div className="challenge-tile__desc">{display?.stadium ? matchDescription(s.description, s.objective) : s.description}</div>
                    <div className="challenge-tile__meta">{formatProgress(scenarioProgress[s.id])}</div>
                  </div>
                  <div className="challenge-tile__actions">
                    <button className="btn btn--primary" aria-description={s.name} onClick={() => onPlay(s)}>
                      {UI_COPY.landing.play}
                    </button>
                    <button className="btn btn--secondary" aria-description={s.name} onClick={() => onLeaderboard(s)}>
                      {UI_COPY.landing.rankings}
                    </button>
                  </div>
                </div>
              );
            })}
            {visibleFreePlayScenarios.length === 0 && (
              <div className="challenge-empty" role="status">
                {UI_COPY.landing.noSpecials}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

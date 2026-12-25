import { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import PageShell from '../components/PageShell';
import Panel from '../components/Panel';
import GameCard from '../gaming/GameCard';
import { platformName, summarise, type Game, type Status } from '../gaming/games';
import { useGaming } from '../gaming/useGaming';

const ClashOfClansModal = lazy(() => import('../components/Gaming/ClashOfClansModal'));

// Used until the admin saves this page in Admin > Public Pages.
const DEFAULTS = {
  title: 'Gaming Showcase & Trophies',
  description: 'My gaming backlog, completions, platinum trophies, and current playthroughs.',
  seoDescription:
    'Track gaming achievements, trophy collections, and gaming backlog by Sonit Mehrotra.',
};

const STATUSES: [Status, string][] = [
  ['completed', 'Completed'],
  ['playing', 'Playing Now'],
  ['backlog', 'Backlog'],
];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function Tally({ games }: { games: Game[] }) {
  const all = summarise(games);
  const list = (parts: string[]) => <small>{parts.join(', ')}</small>;
  return (
    <ul className="rpg-highlights" aria-label="Totals">
      <li>
        <strong>{all.platinums}</strong>
        <span>Platinum trophies</span>
        {all.perfect > 0 && <small>plus {plural(all.perfect, 'more game')} at 100%</small>}
      </li>
      <li>
        <strong>{all.status.completed}</strong>
        <span>of {plural(games.length, 'game')} completed</span>
        {list(all.platforms.map(({ id, count }) => `${count} ${platformName(id)}`))}
      </li>
      <li>
        <strong>{all.unlocked.toLocaleString('en')}</strong>
        <span>of {all.total.toLocaleString('en')} achievements</span>
        <span className="rpg-bar">
          <span className="rpg-bar-fill" style={{ width: `${all.rate}%` }} />
        </span>
        <small>{all.rate}% completion rate</small>
      </li>
      <li>
        <strong>{all.hours.toLocaleString('en')}</strong>
        <span>hours played</span>
        {list(
          all.platforms
            .filter(({ hours }) => hours > 0)
            .map(({ id, hours }) => `${hours}h ${platformName(id)}`),
        )}
      </li>
    </ul>
  );
}

interface FilterProps<T extends string> {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}

function Filter<T extends string>({ label, options, value, onChange }: FilterProps<T>) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          className="rpg-tab"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Showcase({ games, onRefresh }: { games: Game[]; onRefresh: () => Promise<void> }) {
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [platform, setPlatform] = useState('all');
  const [backlogOpen, setBacklogOpen] = useState(false);
  const [openId, setOpenId] = useState<string>();

  if (!games.length) {
    return (
      <p className="py-10 text-center text-muted">Nothing published here yet. Check back soon.</p>
    );
  }

  const all = summarise(games);
  const shown = games.filter(
    (game) =>
      (status === 'all' || game.status === status) &&
      (platform === 'all' || game.platform === platform),
  );
  const [completed, playing, backlog] = STATUSES.map(([id]) =>
    shown.filter((game) => game.status === id),
  );
  const awards = completed.filter((game) => game.award).length;
  const showBacklog = backlogOpen || status === 'backlog';
  const village = games.find((game) => game.id === openId)?.village;

  const cards = (list: Game[], className = '') => (
    <ul className={`rpg-games ${className}`}>
      {list.map((game) => (
        <GameCard
          key={game.id}
          game={game}
          onOpen={game.village ? () => setOpenId(game.id) : undefined}
        />
      ))}
    </ul>
  );

  return (
    <>
      <Tally games={games} />

      <div className="rpg-filters">
        <Filter
          label="Filter by status"
          options={[
            ['all', 'All'],
            ...STATUSES.map(([id, text]): [Status, string] => [id, `${text} (${all.status[id]})`]),
          ]}
          value={status}
          onChange={setStatus}
        />
        <Filter
          label="Filter by platform"
          options={[
            ['all', 'All platforms'],
            ...all.platforms.map(({ id, count }): [string, string] => [
              id,
              `${platformName(id)} (${count})`,
            ]),
          ]}
          value={platform}
          onChange={setPlatform}
        />
      </div>

      {completed.length > 0 && (
        <Panel
          id="trophy-shelf"
          title="Trophy Shelf"
          note={`${plural(completed.length, 'completed game')}${
            awards ? `, ${awards} at platinum or 100%` : ''
          }`}
        >
          {cards(completed)}
        </Panel>
      )}
      {playing.length > 0 && (
        <Panel id="playing-now" title="Playing Now" note={plural(playing.length, 'game')}>
          {cards(playing, 'rpg-games-wide')}
        </Panel>
      )}
      {backlog.length > 0 && (
        <Panel id="backlog" title="Backlog" note={plural(backlog.length, 'game')}>
          {status !== 'backlog' && (
            <button
              type="button"
              className="rpg-btn"
              aria-expanded={showBacklog}
              onClick={() => setBacklogOpen(!backlogOpen)}
            >
              {showBacklog ? 'Hide the backlog' : `Show ${plural(backlog.length, 'game')}`}
            </button>
          )}
          {showBacklog && cards(backlog, 'rpg-games-wide mt-5')}
        </Panel>
      )}
      {!shown.length && (
        <div className="grid justify-items-center gap-4 py-10 text-center">
          <p className="text-muted">No matching games. Try another status or platform.</p>
          <button
            type="button"
            className="rpg-btn"
            onClick={() => {
              setStatus('all');
              setPlatform('all');
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Outside .rpg, whose button styles would override the pop-up's own. */}
      {village &&
        createPortal(
          <Suspense fallback={null}>
            <ClashOfClansModal
              cocData={village}
              onClose={() => setOpenId(undefined)}
              onRefresh={onRefresh}
            />
          </Suspense>,
          document.body,
        )}
    </>
  );
}

export default function GamingPage() {
  const { data, failed, reload } = useGaming();

  if (!data || data.settings?.enabled === false) {
    return (
      <PageShell title="Gaming">
        <main className="rpg-blog">
          <h1 className="sr-only">Gaming</h1>
          <p className="py-10 text-center text-muted" role={failed ? 'alert' : 'status'}>
            {data
              ? 'This page isn’t public right now.'
              : failed
                ? 'The games couldn’t load. Please try again in a moment.'
                : 'Loading…'}
          </p>
        </main>
      </PageShell>
    );
  }

  const settings = { ...DEFAULTS, ...data.settings };
  const title = settings.title || DEFAULTS.title;
  const { description, heroImageUrl } = settings;
  return (
    <PageShell title={title} description={settings.seoDescription || description}>
      <section
        className="rpg-page-head"
        aria-labelledby="gaming-title"
        style={
          heroImageUrl
            ? {
                backgroundImage: `linear-gradient(#0b1020b3, var(--bg)), url(${JSON.stringify(heroImageUrl)})`,
              }
            : undefined
        }
      >
        <h1 id="gaming-title" className="rpg-headline">
          {title}
        </h1>
        {description && <p className="rpg-bio">{description}</p>}
      </section>
      <main className="rpg-blog grid gap-6">
        <Showcase games={data.games} onRefresh={reload} />
      </main>
    </PageShell>
  );
}

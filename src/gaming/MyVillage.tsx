import { useRef, useState, type ReactNode } from 'react';
import Modal from '../components/Modal';
import { plural } from '../utils';
import { PLATFORMS, type Upgrade, type Village } from './games';

// What the game calls Supercell's roles.
const ROLES: Record<string, string> = { leader: 'leader', coLeader: 'co-leader', admin: 'elder' };

const format = (value = 0) => value.toLocaleString('en');
const isMaxed = (item: Upgrade) => item.level >= item.maxLevel;

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="rpg-subtitle">{title}</h3>
        {note && <p className="text-sm text-muted">{note}</p>}
      </header>
      {children}
    </section>
  );
}

/** A card with a level bar for each hero, spell or piece of equipment. */
function Levels({ title, items = [], gear }: { title: string; items?: Upgrade[]; gear?: boolean }) {
  if (!items.length) return null;
  const maxed = items.filter(isMaxed).length;
  return (
    <Section title={title} note={maxed ? `${maxed} of ${items.length} at max level` : undefined}>
      <ul className="rpg-village-grid">
        {items.map((item) => {
          // Only epic equipment goes beyond level 18.
          const rarity = item.maxLevel > 18 ? 'epic' : 'common';
          return (
            <li key={item.name} className={`rpg-gear-box ${gear ? `rarity-${rarity}` : ''}`}>
              {gear && <span className="rpg-rarity">{rarity}</span>}
              <span className="rpg-gear-name">{item.name.replace(/ Spell$/, '')}</span>
              <span className="rpg-bar">
                <span
                  className={`rpg-bar-fill ${isMaxed(item) ? 'is-maxed' : ''}`}
                  style={{ width: `${Math.min(100, (item.level / item.maxLevel) * 100)}%` }}
                />
              </span>
              <span className="text-sm text-muted">
                {isMaxed(item)
                  ? `Level ${item.level} (max)`
                  : `Level ${item.level} of ${item.maxLevel}`}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Fact({ name, value }: { name: string; value?: number }) {
  if (value === undefined) return null;
  return (
    <div>
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="font-semibold">{format(value)}</dd>
    </div>
  );
}

function VillageAndClan({ village }: { village: Village }) {
  const clan = village.clanDetails ?? village.clan;
  return (
    <>
      <Section title="My base">
        <img
          className="block h-auto w-full"
          src="/icons/gaming/coc/clash-of-clans-base.webp"
          alt="The whole base from above"
          width={1920}
          height={884}
        />
        <p className="mt-2 text-sm text-muted">
          A screenshot, because Supercell shares numbers but no pictures of bases or hero skins.
          Open in Game shows the village as it is now.
        </p>
      </Section>
      {clan && (
        <Section title="My clan" note={clan.tag}>
          <div className="rpg-gear-box">
            <div className="flex items-center gap-3">
              {clan.badgeUrls?.large && (
                <img src={clan.badgeUrls.large} alt="" width={56} height={56} />
              )}
              <div className="min-w-0">
                <h4 className="rpg-goal-title">{clan.name}</h4>
                <p className="text-balance text-sm text-muted">
                  {[
                    clan.clanLevel && `Level ${clan.clanLevel}`,
                    clan.members && `${clan.members} of 50 members`,
                    clan.warLeague?.name,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            {clan.description && <p className="mt-2 leading-relaxed">{clan.description}</p>}
            <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
              <Fact name="War wins" value={clan.warWins} />
              <Fact name="War win streak" value={clan.warWinStreak} />
              <Fact name="Capital gold I gave" value={village.clanCapitalContributions} />
            </dl>
          </div>
        </Section>
      )}
    </>
  );
}

function Heroes({ village }: { village: Village }) {
  const from = (place: string) => village.heroes?.filter((hero) => hero.village === place);
  return (
    <>
      <Levels title="Home Village heroes" items={from('home')} />
      <Levels title="Builder Base heroes" items={from('builderBase')} />
      <Levels title="Hero equipment" items={village.heroEquipment} gear />
    </>
  );
}

function SpellsAndArmy({ village }: { village: Village }) {
  const troops = village.troops ?? [];
  return (
    <>
      <Levels title="Spells" items={village.spells} />
      {troops.length > 0 && (
        <Section title="Army" note={`${plural(troops.length, 'troop')} unlocked in both villages`}>
          <ul className="flex flex-wrap gap-2" aria-label="Troops at max level">
            {troops
              .filter((troop) => troop.village === 'home' && isMaxed(troop))
              .map((troop) => (
                <li key={troop.name} className="rpg-chip">
                  {troop.name}, level {troop.level}
                </li>
              ))}
          </ul>
        </Section>
      )}
    </>
  );
}

function Achievements({ village }: { village: Village }) {
  return (
    <Section title="Achievements" note="All three stars earned">
      <ul className="rpg-village-grid rpg-village-wide">
        {village.achievements
          ?.filter((achievement) => achievement.stars === 3)
          .map(({ name, info, completionInfo }, i) => (
            <li key={i} className="rpg-gear-box">
              <span className="text-accent" aria-hidden="true">
                ★★★
              </span>
              <span className="rpg-gear-name">{name}</span>
              {info && <span className="text-sm text-muted">{info}</span>}
              {completionInfo && <span className="text-sm text-muted">{completionInfo}</span>}
            </li>
          ))}
      </ul>
    </Section>
  );
}

interface Props {
  village: Village;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

/** Pop-up with the Clash of Clans village, stored by "Sync Clash of Clans" in the admin. */
export default function MyVillage({ village, onClose, onRefresh }: Props) {
  const [shown, setShown] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);

  // The second part of a name is left out on phones.
  const tabs = [
    { name: 'Village', rest: ' & Clan', Content: VillageAndClan },
    { name: 'Heroes', rest: ' & Equipment', Content: Heroes },
    { name: 'Spells', rest: village.troops?.length ? ' & Army' : '', Content: SpellsAndArmy },
    { name: 'Achievements', rest: '', Content: Achievements },
  ];
  const { Content } = tabs[shown];

  const show = (tab: number) => {
    setShown(tab);
    // Every tab starts at its top, also after scrolling far down in another one.
    const row = tabsRef.current!;
    const box = row.closest('.rpg-modal')!;
    const content = row.nextElementSibling as HTMLElement;
    box.scrollTop = Math.min(box.scrollTop, content.offsetTop - row.offsetHeight);
  };

  const refresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  return (
    <Modal title="Clash of Clans village" onClose={onClose} className="rpg-village">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:pr-10">
        <span className="rpg-village-face" />
        <div className="min-w-0 grow basis-0 text-sm text-muted sm:basis-52">
          <p className="flex flex-wrap items-center gap-x-2 max-sm:pr-8">
            <img src={PLATFORMS.supercell.icon} alt="Supercell" width={20} height={16} />
            Clash of Clans <span>{village.tag}</span>
          </p>
          <h2 className="rpg-title max-sm:pr-8">{village.name}</h2>
          <p className="text-balance">
            Level {village.expLevel}
            {village.clan && `, ${ROLES[village.role ?? ''] ?? 'member'} of ${village.clan.name}`}
          </p>
        </div>
        <div className="flex gap-3 max-sm:w-full">
          <a
            className="rpg-btn rpg-btn-primary whitespace-nowrap max-sm:flex-1 max-sm:px-2"
            href={`https://link.clashofclans.com/en?action=OpenPlayerProfile&tag=${village.tag?.replace('#', '')}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open in Game
          </a>
          <button
            type="button"
            className="rpg-btn max-sm:flex-1 max-sm:px-2 sm:min-w-36"
            disabled={refreshing}
            onClick={refresh}
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <ul className="rpg-highlights rpg-tally mt-5" aria-label="At a glance">
        <li>
          <strong>{village.townHallLevel}</strong>
          <span>Town Hall</span>
          {!!village.townHallWeaponLevel && (
            <small>Weapon level {village.townHallWeaponLevel}</small>
          )}
        </li>
        <li>
          <strong>{village.builderHallLevel}</strong>
          <span>Builder Hall</span>
          <small>
            Best {format(village.bestBuilderBaseTrophies)} trophies
            {village.builderBaseLeague && `, ${village.builderBaseLeague.name}`}
          </small>
        </li>
        <li>
          <strong>{format(village.bestTrophies)}</strong>
          <span>Best trophies</span>
          {(village.bestTrophies ?? 0) >= 5000 && <small>Legends record</small>}
        </li>
        <li>
          <strong>{format(village.warStars)}</strong>
          <span>War stars</span>
        </li>
      </ul>

      <div ref={tabsRef} className="rpg-filter rpg-village-tabs" role="group" aria-label="Show">
        {tabs.map(({ name, rest }, i) => (
          <button
            key={name}
            type="button"
            className="rpg-tab"
            aria-pressed={shown === i}
            onClick={() => show(i)}
          >
            {name}
            {rest && <span className="max-sm:hidden">{rest}</span>}
          </button>
        ))}
      </div>
      <div className="rpg-village-content">
        <Content village={village} />
      </div>
    </Modal>
  );
}

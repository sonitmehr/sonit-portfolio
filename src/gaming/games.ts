import { coverFile } from './coverFile';

/** A publicPages document, edited in Admin > Page builder. */
export interface PageSettings {
  enabled?: boolean;
  title?: string;
  description?: string;
  seoDescription?: string;
  heroImageUrl?: string;
}

/** A hero, spell, troop or piece of equipment in Clash of Clans. */
export interface Upgrade {
  name: string;
  level: number;
  maxLevel: number;
  village?: string;
}

interface Clan {
  tag?: string;
  name?: string;
  clanLevel?: number;
  members?: number;
  description?: string;
  warWins?: number;
  warWinStreak?: number;
  warLeague?: { name: string };
  badgeUrls?: { large?: string };
}

/** A player as Supercell sends them, stored by "Sync Clash of Clans" in the admin. */
export interface Village {
  tag?: string;
  name?: string;
  role?: string;
  expLevel?: number;
  townHallLevel?: number;
  townHallWeaponLevel?: number;
  builderHallLevel?: number;
  bestBuilderBaseTrophies?: number;
  builderBaseLeague?: { name: string };
  bestTrophies?: number;
  warStars?: number;
  clanCapitalContributions?: number;
  clan?: Clan;
  clanDetails?: Clan | null;
  heroes?: Upgrade[];
  heroEquipment?: Upgrade[];
  spells?: Upgrade[];
  troops?: Upgrade[];
  achievements?: { name: string; stars: number; info?: string; completionInfo?: string | null }[];
}

/** A gamingProgress or publicShowcase document. Older ones lack some of these. */
export interface StoredGame {
  id: string;
  title?: string;
  platform?: string;
  genre?: string;
  personalNotes?: string;
  description?: string;
  coverArtUrl?: string;
  imageUrl?: string;
  status?: string;
  completedAt?: string | null;
  playtimeHours?: number;
  playtimeMinutes?: number;
  playtimeDisplay?: string;
  achievementsTotal?: number;
  achievementsUnlocked?: number;
  trophies?: Partial<Game['trophies']>;
  lastPlayedAt?: string | null;
  order?: number;
  isPublic?: boolean;
  cocData?: Village | null;
}

export type Status = 'completed' | 'backlog';

export interface Game {
  id: string;
  title: string;
  /** The admin's own note, or the genre when there is none. */
  note: string;
  platform: string;
  status: Status;
  /** Marked as "Playing Now" in the admin. */
  playing: boolean;
  cover?: string;
  hours: number;
  playtime: string;
  unlocked: number;
  total: number;
  trophies: { platinum: number; gold: number; silver: number; bronze: number };
  /** Has the platinum, or everything there is to unlock. */
  award?: 'platinum' | 'perfect';
  /** ISO time, or '' when the platform doesn't say. */
  lastPlayed: string;
  order: number;
  /** Clash of Clans village, shown in its own pop-up. */
  village?: Village;
}

export const PLATFORMS: Record<string, { label: string; icon?: string }> = {
  psn: { label: 'PlayStation', icon: '/icons/gaming/platforms/playstation-logo-white.png' },
  steam: { label: 'Steam', icon: '/icons/gaming/platforms/steam-logo.png' },
  supercell: { label: 'Supercell', icon: '/icons/gaming/platforms/supercell-logo-white.png' },
  switch: { label: 'Nintendo Switch' },
  xbox: { label: 'Xbox' },
  pc: { label: 'PC' },
};
export const platformName = (id: string) => PLATFORMS[id]?.label ?? 'Other';

const ALIASES: Record<string, string> = { playstation: 'psn', coc: 'supercell' };

// Our own copies, for networks that block PlayStation and Steam (npm run gaming:covers).
const copies = import.meta.glob<string>('./covers/*', {
  eager: true,
  query: '?url',
  import: 'default',
});

function findCover(url?: string) {
  if (!url || !/^https?:/.test(url)) return url || undefined;
  return copies[`./covers/${coverFile(url)}`] ?? url;
}

/** PlayStation sends "ROLE_PLAYING_GAMES". Anything typed by hand stays as it is. */
function tidyGenre(genre: string) {
  if (/[a-z]/.test(genre)) return genre;
  const text = genre.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const isSyncNote = (note: string) => /^Synced from (Steam|PSN)/.test(note);

export function toGame(stored: StoredGame): Game {
  const title = stored.title ?? '';
  const raw = (stored.platform ?? '').toLowerCase().trim();
  const platform = /clash of clans/i.test(title) ? 'supercell' : (ALIASES[raw] ?? raw);
  const genre = (stored.genre ?? '').trim();
  const note = stored.description || stored.personalNotes || '';
  const hours =
    Number(stored.playtimeHours) || Math.round((Number(stored.playtimeMinutes) || 0) / 6) / 10;
  const total = Number(stored.achievementsTotal) || 0;
  const unlocked = Number(stored.achievementsUnlocked) || 0;
  const trophies = {
    platinum: Number(stored.trophies?.platinum) || 0,
    gold: Number(stored.trophies?.gold) || 0,
    silver: Number(stored.trophies?.silver) || 0,
    bronze: Number(stored.trophies?.bronze) || 0,
  };
  const finished = stored.status === 'completed' || (!stored.status && !!stored.completedAt);

  return {
    id: stored.id,
    title,
    note: note && !isSyncNote(note) ? note : genre.toLowerCase() === raw ? '' : tidyGenre(genre),
    platform,
    status: finished ? 'completed' : 'backlog',
    playing: stored.status === 'in_progress',
    cover: findCover(stored.coverArtUrl || stored.imageUrl),
    hours,
    playtime: stored.playtimeDisplay || (hours > 0 ? `${hours}h played` : ''),
    unlocked,
    total,
    trophies,
    award:
      platform === 'psn' && trophies.platinum > 0
        ? 'platinum'
        : total > 0 && unlocked >= total
          ? 'perfect'
          : undefined,
    lastPlayed: stored.lastPlayedAt ?? '',
    order: stored.order ?? 99,
    village: stored.cocData ?? undefined,
  };
}

/** The admin's order first, then awards, then the most played. */
export const byRank = (a: Game, b: Game) =>
  a.order - b.order ||
  Number(!a.award) - Number(!b.award) ||
  b.hours - a.hours ||
  b.unlocked - a.unlocked;

export function summarise(games: Game[]) {
  const sum = (pick: (game: Game) => number) => games.reduce((all, game) => all + pick(game), 0);
  const count = (test: (game: Game) => boolean) => games.filter(test).length;
  const total = sum((game) => game.total);
  const unlocked = sum((game) => game.unlocked);
  // Platforms in the order above, then any the list does not know.
  const known = Object.keys(PLATFORMS);
  const rank = (id: string) => (known.includes(id) ? known.indexOf(id) : known.length);
  const platforms = [...new Set(games.map((game) => game.platform))]
    .sort((a, b) => rank(a) - rank(b))
    .map((id) => ({
      id,
      count: count((game) => game.platform === id),
      hours: Math.round(sum((game) => (game.platform === id ? game.hours : 0)) * 10) / 10,
    }));

  return {
    platinums: count((game) => game.award === 'platinum'),
    perfect: count((game) => game.award === 'perfect'),
    status: {
      completed: count((game) => game.status === 'completed'),
      backlog: count((game) => game.status === 'backlog'),
    },
    unlocked,
    total,
    rate: total ? Math.round((unlocked / total) * 100) : 0,
    hours: Math.round(sum((game) => game.hours) * 10) / 10,
    platforms,
  };
}

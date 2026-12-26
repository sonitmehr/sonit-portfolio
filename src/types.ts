export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type SkillTier = 'Novice' | 'Apprentice' | 'Adept' | 'Expert' | 'Master';

/** A small illustration on a quest card. `merge` reads as inputs, then one output. */
export interface Diagram {
  kind: 'flow' | 'bars' | 'merge' | 'monitors';
  steps: string[];
}

export interface Profile {
  name: string;
  class: string; // e.g. "Full-Stack Developer"
  tagline: string; // one-line pitch
  headline?: string; // large intro line beside the character card
  bio?: string; // smaller paragraph under the headline
  position?: string; // full job title, shown under the name instead of class
  facts?: { label: string; value: string }[]; // details listed under the name
  highlights?: { value: string; label: string }[]; // standout numbers under the hero
  location: string;
  avatarImageUrl: string; // 2D fallback (always required)
  avatarModelUrl?: string; // .glb in Cloud Storage (optional)
  resumeUrl: string; // PDF in Cloud Storage
  coverLetterUrl?: string; // optional PDF
  email: string;
  socials: { label: string; url: string; icon: string }[];
  openToWork: boolean;
}

export interface Stat {
  id: string;
  name: string; // "Frontend"
  value: number; // 0–100, drives bar width
  tier: SkillTier; // shown as text next to the bar
  details?: string; // tooltip
  order: number;
}

export interface InventoryItem {
  id: string;
  name: string; // "React"
  flavorName?: string; // "Shield of Components" (optional fun name)
  icon: string; // simple-icons slug or /icons/x.svg
  years: number;
  usedAt: string[]; // project/company names
  category: 'language' | 'framework' | 'tool' | 'cloud' | 'design';
  learning?: boolean; // renders as a "?" slot: currently learning
  order?: number; // optional orders keep seed.json order in Firestore
}

export interface Gear {
  // certifications
  id: string;
  slot: 'helmet' | 'armor' | 'weapon' | 'shield' | 'boots' | 'amulet';
  name: string;
  issuer: string;
  date: string; // ISO yyyy-mm
  credentialUrl?: string;
  order?: number;
}

export interface Quest {
  // projects
  id: string;
  title: string;
  rarity: Rarity; // legendary = flagship project
  headline?: string; // outcome in a few words, shown large on the card
  group?: 'work' | 'personal'; // main or side quest, defaults to work
  diagram?: Diagram;
  summary: string; // one line, shown on card
  boss: string; // the problem
  strategy: string; // what the owner did / their role
  loot: string[]; // measurable results, e.g. "Cut load time 40%"
  tech: string[]; // InventoryItem ids
  imageUrl?: string;
  liveUrl?: string;
  repoUrl?: string;
  date: string;
  order: number;
}

export interface Campaign {
  // work + education
  id: string;
  type: 'job' | 'education' | 'internship';
  title: string;
  org: string;
  start: string;
  end?: string; // undefined = "Present"
  highlights: string[];
}

export interface Passive {
  id: string;
  name: string; // "Team Player"
  effect: string; // "+20% team morale in group projects"
  order?: number;
}

export interface Trophy {
  id: string;
  title: string;
  issuer: string;
  date: string;
  icon: string; // emoji or svg path
  description: string;
  url?: string; // opens in a new tab
  page?: string; // a page of this site, e.g. "/gaming"; wins over url
  order?: number;
}

export interface Portfolio {
  profile: Profile;
  stats: Stat[];
  inventory: InventoryItem[];
  gear: Gear[];
  quests: Quest[];
  campaign: Campaign[];
  passives: Passive[];
  trophies: Trophy[];
}

export interface BucketCategory {
  id: string;
  label: string;
  icon: string;
  color?: string;
}

export type BucketStatus = 'todo' | 'doing' | 'completed';
export type BucketDifficulty = 'casual' | 'moderate' | 'challenging' | 'epic';

/** A bucketList document. Only items with isPublic are readable by visitors. */
export interface BucketItem {
  id: string;
  title: string;
  description?: string;
  category: string;
  difficulty?: BucketDifficulty;
  xpValue?: number;
  status?: BucketStatus;
  completedAt?: string | null;
  targetDate?: string;
  imageUrl?: string;
  location?: string;
  kind?: string;
  featured?: boolean;
  isPublic?: boolean;
  createdAt?: string;
}

export interface BlogPhoto {
  url: string;
  /** Small copy for cards and the gallery. Missing on photos added before Dec 2026. */
  thumbUrl?: string;
  caption?: string;
}

/** A blogPosts document. Visitors can read it once isPublic is set. */
export interface BlogPost {
  id: string;
  title: string;
  /** YYYY-MM-DD, the day the trip or event happened, or its first day. */
  date: string;
  /** YYYY-MM-DD, the last day. Missing or empty when it took one day. */
  endDate?: string;
  location?: string;
  /** Link to the place on Google Maps, shown only on the post's own page. */
  mapsUrl?: string;
  summary?: string;
  /** Plain text. Blank lines separate paragraphs. */
  body?: string;
  coverUrl?: string;
  /** Tiny blurred cover as a data: URL, shown until the photo arrives. */
  coverBlur?: string;
  photos?: BlogPhoto[];
  /** Id of the bucketList goal this post is about. */
  goalId?: string;
  isPublic?: boolean;
}

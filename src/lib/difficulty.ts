import type { BucketDifficulty } from '../types';

/** How hard a goal, skill, game or card is, easiest first. */
export const DIFFICULTY_OPTIONS: { value: BucketDifficulty; label: string }[] = [
  { value: 'casual', label: 'Casual' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'challenging', label: 'Challenging' },
  { value: 'epic', label: 'Epic' },
];

interface Rated {
  difficulty?: string;
}

/** Without a difficulty something is shown as moderate, so it is sorted as moderate too. */
const rank = ({ difficulty = 'moderate' }: Rated) =>
  DIFFICULTY_OPTIONS.findIndex(({ value }) => value === difficulty);

/** Sorts the hardest first. */
export const hardestFirst = (a: Rated, b: Rated) => rank(b) - rank(a);

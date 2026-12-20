import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import type { BlogPost, BucketItem } from '../types';

interface Entry {
  key: string;
  month: string; // YYYY-MM
  title: string;
  done: boolean;
  location?: string;
  postId?: string;
}

const MONTH = (month: string) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1).toLocaleDateString('en-GB', {
    month: 'short',
  });

/**
 * Done goals sit at the month they were completed, open goals at their target
 * date, and posts not tied to a goal at their own date. Undated goals are
 * counted under "Someday". Purchases (the gear category) are left out.
 */
function buildTimeline(items: BucketItem[], posts: BlogPost[]) {
  const now = new Date().toISOString().slice(0, 7);
  const postFor = new Map(posts.filter((p) => p.goalId).map((p) => [p.goalId!, p.id]));
  const entries: Entry[] = [];
  let someday = 0;

  for (const item of items) {
    if (item.category === 'gear') continue;
    const done = item.status === 'completed';
    const month = (done ? item.completedAt : item.targetDate)?.slice(0, 7);
    if (!month) {
      if (!done) someday++;
      continue;
    }
    entries.push({
      key: item.id,
      month,
      title: item.title,
      done,
      location: item.location,
      postId: postFor.get(item.id),
    });
  }
  const goalIds = new Set(items.filter((item) => item.category !== 'gear').map((item) => item.id));
  for (const post of posts) {
    if (post.goalId && goalIds.has(post.goalId)) continue;
    const month = post.date.slice(0, 7);
    entries.push({
      key: `post-${post.id}`,
      month,
      title: post.title,
      done: month <= now,
      location: post.location,
      postId: post.id,
    });
  }

  entries.sort((a, b) => a.month.localeCompare(b.month) || Number(b.done) - Number(a.done));
  return { entries, someday, now };
}

interface Props {
  items: BucketItem[];
  posts: BlogPost[];
  onSomeday?: () => void;
}

export default function Timeline({ items, posts, onSomeday }: Props) {
  const { entries, someday, now } = buildTimeline(items, posts);
  const nowIndex = entries.findIndex((entry) => entry.month > now);
  const years = [...new Set(entries.map((entry) => entry.month.slice(0, 4)))];
  const nowMark = (
    <li className="rpg-tl-now" aria-label="Today">
      <span>Now</span>
    </li>
  );

  if (!entries.length && !someday) return <p className="text-muted">Nothing scheduled yet.</p>;

  return (
    <div className="grid gap-5">
      <ol className="rpg-tl">
        {years.map((year) => {
          const inYear = entries.filter((entry) => entry.month.startsWith(year));
          // When the next entry opens a later year, "Now" goes above that year's heading.
          const nowFirst = entries.indexOf(inYear[0]) === nowIndex && year > now.slice(0, 4);
          return (
            <Fragment key={year}>
              {nowFirst && nowMark}
              <li>
                <h3 className="rpg-subtitle mb-2">{year}</h3>
                <ol className="grid gap-1">
                  {inYear.map((entry) => (
                    <Fragment key={entry.key}>
                      {!nowFirst && entries.indexOf(entry) === nowIndex && nowMark}
                      <li className={`rpg-tl-item ${entry.done ? 'is-done' : ''}`}>
                        <span className="rpg-tl-month">{MONTH(entry.month)}</span>
                        <span className="rpg-pin" aria-hidden="true" />
                        <span className="min-w-0">
                          <span className="sr-only">{entry.done ? 'Done: ' : 'Upcoming: '}</span>
                          {entry.postId ? (
                            <Link to={`/blog/${entry.postId}`} className="rpg-link font-semibold">
                              {entry.title}
                            </Link>
                          ) : (
                            <span className="font-semibold">{entry.title}</span>
                          )}
                          {entry.location && (
                            <span className="block text-sm text-muted">{entry.location}</span>
                          )}
                        </span>
                      </li>
                    </Fragment>
                  ))}
                </ol>
              </li>
            </Fragment>
          );
        })}
        {nowIndex === -1 && entries.length > 0 && nowMark}
      </ol>
      {someday > 0 && (
        <p className="text-sm text-muted">
          Someday: {someday} more goals without a date.{' '}
          {onSomeday && (
            <button type="button" className="rpg-link text-accent" onClick={onSomeday}>
              See the bucket list
            </button>
          )}
        </p>
      )}
    </div>
  );
}

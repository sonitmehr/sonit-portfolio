import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import Panel from '../components/Panel';
import type { BlogPost } from '../types';
import { plural } from '../utils';
import { findDaysOut, findMonths, sumUpYear, tripLength, type Month } from './calendar';
import { formatDates } from './useBlog';

/** The day whose trip is on show, with `day` counted from 0. */
interface Shown {
  month: string;
  day: number;
  /** Under the day instead of above it, where it would leave the screen. */
  below: boolean;
}

/** From 1 for a day trip to 4 for a week or more. */
const brightness = (days: number) => (days >= 7 ? 4 : days >= 4 ? 3 : days >= 2 ? 2 : 1);

/** Months in a row: two on a phone, up to five on a computer. */
const countColumns = () =>
  2 + [640, 900, 1200].filter((px) => matchMedia(`(min-width: ${px}px)`).matches).length;

// Lasts for the visit, so coming back from a post finds the same months.
let openedAll = false;

function MonthTile({
  month,
  shown,
  onShow,
}: {
  month: Month;
  shown?: Shown;
  onShow: (shown?: Shown) => void;
}) {
  const at = shown?.month === month.id ? shown.day : -1;
  const trip = month.days[at];
  // The shown day's row in the grid, where the weekdays are the first one.
  const row = Math.floor((month.offset + at) / 7) + 2;
  const show = (day: number, link: Element) =>
    onShow({ month: month.id, day, below: link.getBoundingClientRect().top < 170 });

  return (
    <li>
      <h3 className="rpg-month">{month.name}</h3>
      <div className="rpg-days">
        {[...'MTWTFSS'].map((letter, i) => (
          <small key={i} aria-hidden="true">
            {letter}
          </small>
        ))}
        {month.days.map((post, day) => {
          const style = day === 0 ? { gridColumnStart: month.offset + 1 } : undefined;
          if (!post) {
            return (
              <span key={day} className="rpg-day" style={style} aria-hidden="true">
                {day + 1}
              </span>
            );
          }
          // Keyboards and screen readers get each trip once, not once per day.
          const first = month.days.indexOf(post) === day;
          return (
            <Link
              key={day}
              to={`/blog/${post.id}`}
              style={style}
              className={`rpg-day trip-${brightness(tripLength(post))} ${day === at ? 'is-shown' : ''}`}
              aria-label={`${day + 1}: ${post.title}, ${formatDates(post)}`}
              aria-hidden={first ? undefined : true}
              tabIndex={first ? undefined : -1}
              onPointerEnter={(e) => e.pointerType === 'mouse' && show(day, e.currentTarget)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && onShow()}
              onFocus={(e) =>
                e.currentTarget.matches(':focus-visible') && show(day, e.currentTarget)
              }
              onClick={(e) => {
                // A finger can't hover: its first tap shows the trip, the next one opens it.
                if (post === trip || matchMedia('(hover: hover)').matches) return;
                e.preventDefault();
                show(day, e.currentTarget);
              }}
            >
              {day + 1}
            </Link>
          );
        })}
        {trip && (
          <Link
            to={`/blog/${trip.id}`}
            className={`rpg-daytip ${shown?.below ? 'is-below' : ''}`}
            style={{ gridRow: `${row} / ${row + 1}` }}
            aria-hidden="true"
            tabIndex={-1}
          >
            <strong>{trip.title}</strong>
            <span className="text-muted">
              {formatDates(trip)}
              {tripLength(trip) > 1 &&
                ` (${plural(tripLength(trip), 'day').replace(' ', '\u00a0')})`}
            </span>
            <span className="rpg-daytip-read">Read post →</span>
          </Link>
        )}
      </div>
    </li>
  );
}

/** Heat map of the days out: the longer the trip, the brighter its days. */
export default function DaysOut({ posts }: { posts: BlogPost[] }) {
  const [columns, setColumns] = useState(countColumns);
  const [all, setAll] = useState(openedAll);
  const [shown, setShown] = useState<Shown>();
  const days = findDaysOut(posts);
  const months = findMonths(days);

  useEffect(() => {
    const onResize = () => setColumns(countColumns());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!shown) return;
    const onAway = (event: Event) => {
      if (!(event.target as Element).closest('.rpg-days a')) setShown(undefined);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setShown(undefined);
    document.addEventListener('pointerdown', onAway);
    document.addEventListener('focusin', onAway);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onAway);
      document.removeEventListener('focusin', onAway);
      document.removeEventListener('keydown', onKey);
    };
  }, [shown]);

  const toggle = () => {
    openedAll = !all;
    flushSync(() => setAll(openedAll));
    // Without this, folding away many months leaves you far down among the posts.
    if (!openedAll) document.getElementById('days-out')?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <Panel id="days-out" title="Days out" note={sumUpYear(days)} className="mb-6 max-sm:px-3">
      <ul
        className="rpg-months"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {months.slice(0, all ? undefined : columns).map((month) => (
          <MonthTile key={month.id} month={month} shown={shown} onShow={setShown} />
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap-reverse items-center gap-x-6 gap-y-4">
        {months.length > columns && (
          <button
            type="button"
            className="rpg-btn max-sm:w-full"
            aria-expanded={all}
            onClick={toggle}
          >
            {all ? 'Fewer months' : 'Older months'}
          </button>
        )}
        <p className="rpg-days-key sm:ml-auto" aria-hidden="true">
          Day trip
          {[1, 2, 3, 4].map((step) => (
            <i key={step} className={`trip-${step}`} />
          ))}
          A week or more
        </p>
      </div>
    </Panel>
  );
}

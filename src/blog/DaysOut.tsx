import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../components/Modal';
import type { BlogPost } from '../types';
import { plural } from '../utils';
import { findDaysOut, findMonths, sumUpYear, tripLength, type Month } from './calendar';
import { formatDates } from './useBlog';

/** The day whose trip is on show, with `day` counted from 0. */
interface Shown {
  month: string;
  day: number;
}

/** From 1 for a day trip to 4 for a week or more. */
const brightness = (days: number) => (days >= 7 ? 4 : days >= 4 ? 3 : days >= 2 ? 2 : 1);

// Asks the device, not the event: Safari calls some events of a finger tap a mouse's.
const canHover = () => matchMedia('(hover: hover)').matches;

/** Shows a trip's box below its day, or above where only that side has room for it. */
const place = (box: HTMLElement | null) => {
  if (!box) return;
  const list = box.closest('.rpg-months')!.getBoundingClientRect();
  const fits = () => {
    const { top, bottom } = box.getBoundingClientRect();
    return top >= list.top && bottom <= list.bottom;
  };
  if (fits()) return;
  box.classList.remove('is-below');
  if (fits()) return;
  box.classList.add('is-below');
  // A phone held sideways: move the list. Not under a mouse, it would end up on another day.
  if (!canHover()) box.scrollIntoView({ block: 'nearest' });
};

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
  const show = (day: number) => onShow({ month: month.id, day });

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
              onPointerEnter={() => canHover() && show(day)}
              onPointerLeave={() => canHover() && onShow()}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(day)}
              onClick={(e) => {
                // A finger can't hover: its first tap shows the trip, the next one opens it.
                if (post === trip || canHover()) return;
                e.preventDefault();
                show(day);
              }}
            >
              {day + 1}
            </Link>
          );
        })}
        {trip && (
          <Link
            key={at}
            ref={place}
            to={`/blog/${trip.id}`}
            className="rpg-daytip is-below"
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

/** Pop-up with a calendar of the days out: the longer the trip, the brighter its days. */
export default function DaysOut({ posts, onClose }: { posts: BlogPost[]; onClose: () => void }) {
  const [shown, setShown] = useState<Shown>();
  const days = findDaysOut(posts);

  useEffect(() => {
    if (!shown) return;
    const onAway = (event: Event) => {
      if (!(event.target as Element).closest('.rpg-days a')) setShown(undefined);
    };
    document.addEventListener('pointerdown', onAway);
    document.addEventListener('focusin', onAway);
    return () => {
      document.removeEventListener('pointerdown', onAway);
      document.removeEventListener('focusin', onAway);
    };
  }, [shown]);

  return (
    <Modal title="Days out" onClose={onClose} className="rpg-calendar pb-0 max-sm:px-3 sm:pb-0">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="rpg-title">Days out</h2>
          <p className="text-sm text-muted">{sumUpYear(days)}</p>
        </div>
        <p className="rpg-days-key" aria-hidden="true">
          Day trip
          {[1, 2, 3, 4].map((step) => (
            <i key={step} className={`trip-${step}`} />
          ))}
          A week or more
        </p>
      </div>
      <ul className="rpg-months">
        {findMonths(days).map((month) => (
          <MonthTile key={month.id} month={month} shown={shown} onShow={setShown} />
        ))}
      </ul>
    </Modal>
  );
}

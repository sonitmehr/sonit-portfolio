import { useState, type ReactNode } from 'react';
import { addDays } from '../../../../functions/shared.mjs';
import { findDaysOut } from '../../../blog/calendar';
import { formatDates } from '../../../blog/useBlog';
import PostEditor from '../Blog/PostEditor';
import { deletePost, type Post } from '../Blog/posts';
import Icon from '../Icon';
import Month from '../Month';
import { useCollection } from '../useCollection';
import type { useNotice } from '../useNotice';
import type { Goal } from './goals';
import {
  createDraft,
  describeMonth,
  formatWhen,
  listMonths,
  type sortTrips,
  type Trip,
} from './trips';

interface RowProps {
  trip: Trip;
  /** On the right, such as "in 14 days". */
  when?: string;
  onEdit: () => void;
  /** Buttons for what can be done next. */
  children?: ReactNode;
}

function TripRow({ trip, when, onEdit, children }: RowProps) {
  return (
    <li>
      <button type="button" className="md-row md-hover" onClick={onEdit} aria-haspopup="dialog">
        <span className="md-sr">Edit</span>
        <span className="md-row-text">
          <span className="md-row-title">{trip.title}</span>
          <span className="md-note">{formatDates(trip)}</span>
          {trip.location && <span className="md-note">{trip.location}</span>}
          {trip.note && <span className="bl-description">{trip.note}</span>}
        </span>
        {when && <span className="md-note">{when}</span>}
      </button>
      {children && <div className="md-actions bl-next">{children}</div>}
    </li>
  );
}

/** So many of those that are over show at first. */
const SHOWN = 3;

interface Props extends Pick<ReturnType<typeof useNotice>, 'show' | 'save'> {
  trips: ReturnType<typeof sortTrips>;
  goals: Goal[];
  today: string;
  /** Opens a trip, or a new one that starts with this. */
  onPlan: (trip: Partial<Trip>) => void;
  onTick: (goal: Goal) => void;
}

/** The Calendar tab: what is planned, and what can be done with it once it is over. */
export default function Calendar(props: Props) {
  const { trips, goals, today, show, save, onPlan, onTick } = props;
  const { items: posts } = useCollection<Post>('blogPosts');
  const [creating, setCreating] = useState(false);
  const [writing, setWriting] = useState<Post>();
  const [showsAll, setShowsAll] = useState(false);

  const { all, upcoming, past } = trips;
  const days = findDaysOut(all);

  const create = async (trip: Trip) => {
    setCreating(true);
    await save(createDraft(trip), 'Draft created. You’ll also find it under Blog.');
    setCreating(false);
  };

  const propsOf = (day: string) => {
    const trip = days.get(day);
    const looks = [
      'md-hover',
      day < today && 'bl-over',
      day === today && 'bl-today',
      trip && 'bl-trip',
      // The days of a trip are one bar.
      trip && trip === days.get(addDays(day, -1)) && 'bl-came-on',
      trip && trip === days.get(addDays(day, 1)) && 'bl-goes-on',
    ];
    return {
      className: looks.filter(Boolean).join(' '),
      title: trip?.title,
      onClick: () => onPlan(trip ?? { date: day }),
    };
  };

  return (
    <div className="bl-calendar">
      <section className="md-card" aria-labelledby="bl-months-title">
        <h2 id="bl-months-title" className="md-sr">
          Your calendar
        </h2>
        {/* For a mouse or a finger. Everything in it is in the lists as well. */}
        <ul className="md-months">
          {listMonths([...days.keys()], today).map((month) => (
            <Month key={month} month={month} label={describeMonth(all, month)} propsOf={propsOf} />
          ))}
        </ul>
      </section>
      <div className="md-stack">
        <section className="md-stack" aria-labelledby="bl-upcoming-title">
          <div className="md-head">
            <h2 id="bl-upcoming-title">Upcoming</h2>
            <button type="button" className="md-btn" onClick={() => onPlan({})}>
              <Icon name="add" />
              Add trip or event
            </button>
          </div>
          {upcoming.length > 0 ? (
            <div className="md-card bl-list">
              <ul className="md-list">
                {upcoming.map((trip) => (
                  <TripRow
                    key={trip.id}
                    trip={trip}
                    when={formatWhen(trip, today)}
                    onEdit={() => onPlan(trip)}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <p className="md-card">
              Nothing planned yet. Tap a day, or the calendar button next to a goal.
            </p>
          )}
        </section>
        {past.length > 0 && (
          <section className="md-stack" aria-labelledby="bl-past-title">
            <h2 id="bl-past-title">Past</h2>
            <div className="md-card bl-list">
              <ul className="md-list">
                {past.slice(0, showsAll ? undefined : SHOWN).map((trip) => {
                  const goal = goals.find(({ id }) => id === trip.goalId);
                  const post = posts?.find(({ id }) => id === trip.postId);
                  return (
                    <TripRow key={trip.id} trip={trip} onEdit={() => onPlan(trip)}>
                      {posts && !post && (
                        <button
                          type="button"
                          className="md-btn"
                          disabled={creating}
                          onClick={() => create(trip)}
                        >
                          Create draft post
                          <span className="md-sr">: {trip.title}</span>
                        </button>
                      )}
                      {post && !post.isPublic && (
                        <button
                          type="button"
                          className="md-btn"
                          onClick={() => setWriting(post)}
                          aria-haspopup="dialog"
                        >
                          Open draft
                          <span className="md-sr">: {post.title}</span>
                        </button>
                      )}
                      {post?.isPublic && (
                        <a
                          className="md-btn"
                          href={`/blog/${post.id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          View post
                          <span className="md-sr">: {post.title}</span>
                        </a>
                      )}
                      {goal && goal.status !== 'completed' && (
                        <button type="button" className="md-btn" onClick={() => onTick(goal)}>
                          Tick off goal
                          <span className="md-sr">: {goal.title}</span>
                        </button>
                      )}
                    </TripRow>
                  );
                })}
              </ul>
            </div>
            {past.length > SHOWN && !showsAll && (
              <div className="md-actions">
                <button type="button" className="md-btn" onClick={() => setShowsAll(true)}>
                  Show all {past.length}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
      {writing && (
        <PostEditor
          post={writing}
          onSaved={(isPublic) => show(isPublic ? 'Post published.' : 'Saved as a draft.')}
          onDelete={() => save(deletePost(writing), 'Post deleted.')}
          onClose={() => setWriting(undefined)}
        />
      )}
    </div>
  );
}

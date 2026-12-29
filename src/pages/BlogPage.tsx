import { useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PageShell from '../components/PageShell';
import DaysOut from '../blog/DaysOut';
import Timeline from '../blog/Timeline';
import { formatDates, useBlog } from '../blog/useBlog';
import type { BlogPost } from '../types';

function PostCard({ post, first }: { post: BlogPost; first: boolean }) {
  const photos = post.photos?.length ?? 0;
  const cover = post.photos?.find((photo) => photo.url === post.coverUrl)?.thumbUrl;
  return (
    <li className="rpg-post">
      <Link to={`/blog/${post.id}`} className="rpg-post-link">
        {post.coverUrl ? (
          <img
            className="rpg-post-cover"
            src={cover ?? post.coverUrl}
            alt=""
            loading={first ? 'eager' : 'lazy'}
            style={post.coverBlur ? { backgroundImage: `url("${post.coverBlur}")` } : undefined}
          />
        ) : (
          <span className="rpg-post-cover rpg-post-nocover" aria-hidden="true">
            ✦
          </span>
        )}
        <span className="grid gap-2 p-5">
          <span className="text-sm text-muted">
            {[formatDates(post), post.location].filter(Boolean).join(' · ')}
          </span>
          <span className="rpg-goal-title">{post.title}</span>
          {post.summary && <span className="text-muted">{post.summary}</span>}
          <span className="text-sm text-accent">
            Read post{photos > 0 && ` · ${photos} photo${photos === 1 ? '' : 's'}`}
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function BlogPage() {
  const { data, failed } = useBlog();
  const posts = data?.posts ?? [];
  const { hash } = useLocation();
  const navigate = useNavigate();

  // The calendar has its own address, so Back closes it, and returns to it from a post opened there.
  const openedHere = useRef(false);
  const openCalendar = () => {
    openedHere.current = true;
    navigate({ hash: 'calendar' });
  };
  const closeCalendar = () => {
    if (openedHere.current) navigate(-1);
    else navigate({ hash: '' }, { replace: true });
    openedHere.current = false;
  };

  return (
    <PageShell title="Blog" heading="My Blog">
      <main>
        {posts.length > 0 && (
          <div className="rpg-htl-wrap">
            <Timeline posts={posts} />
            <div className="rpg-htl-side">
              <button
                type="button"
                className="rpg-btn"
                aria-haspopup="dialog"
                onClick={openCalendar}
              >
                Calendar View
              </button>
              {data?.cardsOpen && (
                <Link to="/credit-cards" className="rpg-btn">
                  My Credit Card Collection
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="rpg-blog">
          {!data && !failed && (
            <p className="text-center text-muted" role="status">
              Loading…
            </p>
          )}
          {failed && (
            <p className="text-center text-muted" role="alert">
              The blog couldn&apos;t load. Please try again in a moment.
            </p>
          )}
          {data &&
            (posts.length ? (
              <ul className="rpg-posts" aria-label="Posts">
                {posts.map((post, i) => (
                  <PostCard key={post.id} post={post} first={i === 0} />
                ))}
              </ul>
            ) : (
              <p className="text-center text-muted">The first post is on its way.</p>
            ))}
        </div>
      </main>
      {hash === '#calendar' && posts.length > 0 && (
        <DaysOut posts={posts} onClose={closeCalendar} />
      )}
    </PageShell>
  );
}

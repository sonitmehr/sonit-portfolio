import { Link, useSearchParams } from 'react-router-dom';
import BlogShell from '../blog/BlogShell';
import BucketSections from '../blog/BucketSections';
import Timeline from '../blog/Timeline';
import { formatDay, useBlog, useMedia } from '../blog/useBlog';
import type { BlogPost } from '../types';

const TABS = [
  ['posts', 'Posts'],
  ['bucket-list', 'Bucket List'],
] as const;
type Tab = (typeof TABS)[number][0];

function PostCard({ post }: { post: BlogPost }) {
  const photos = post.photos?.length ?? 0;
  return (
    <li className="rpg-post">
      <Link to={`/blog/${post.id}`} className="rpg-post-link">
        {post.coverUrl ? (
          <img className="rpg-post-cover" src={post.coverUrl} alt="" loading="lazy" />
        ) : (
          <span className="rpg-post-cover rpg-post-nocover" aria-hidden="true">
            ✦
          </span>
        )}
        <span className="grid gap-2 p-5">
          <span className="text-sm text-muted">
            {[formatDay(post.date), post.location].filter(Boolean).join(' · ')}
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
  const [params, setParams] = useSearchParams();
  const wide = useMedia('(min-width: 1024px)');
  const requested = params.get('tab');
  // Without posts yet, the bucket list is the more useful first view.
  const fallback: Tab = data && !data.posts.length ? 'bucket-list' : 'posts';
  const tab: Tab = requested === 'posts' || requested === 'bucket-list' ? requested : fallback;
  const showTab = (next: Tab) => {
    setParams(next === fallback ? {} : { tab: next });
    window.scrollTo({ top: 0 });
  };

  const timeline = data && (
    <Timeline
      items={data.items}
      posts={data.posts}
      onSomeday={tab === 'bucket-list' ? undefined : () => showTab('bucket-list')}
    />
  );

  return (
    <BlogShell
      title="Blog"
      nav={TABS.map(([id, label]) => (
        <a
          key={id}
          href={id === fallback ? '/blog' : `/blog?tab=${id}`}
          aria-current={tab === id ? 'page' : undefined}
          onClick={(event) => {
            event.preventDefault();
            showTab(id);
          }}
        >
          {label}
        </a>
      ))}
    >
      <section className="grid gap-4 px-4 pb-2 pt-8 text-center" aria-labelledby="blog-title">
        <h1 id="blog-title" className="rpg-headline">
          Blog
        </h1>
        <p className="rpg-bio">
          Trips, treks and the things I&apos;m trying, with photos. Plus the bucket list that keeps
          me moving.
        </p>
        <div className="flex justify-center gap-1" role="group" aria-label="View">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="rpg-tab"
              aria-pressed={tab === id}
              onClick={() => showTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="rpg-blog">
        {data && !wide && (
          <details className="rpg-panel rpg-tl-mobile p-5">
            <summary className="rpg-subtitle">Timeline: done and upcoming</summary>
            <div className="mt-4">{timeline}</div>
          </details>
        )}

        <main className="grid min-w-0 content-start gap-[22px]">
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
          {data && tab === 'posts' && (
            <section aria-label="Posts">
              {data.posts.length ? (
                <ul className="rpg-posts">
                  {data.posts.map((post) => (
                    <PostCard key={post.id} post={post} />
                  ))}
                </ul>
              ) : (
                <p className="text-center text-muted">The first post is on its way.</p>
              )}
            </section>
          )}
          {data && tab === 'bucket-list' && (
            <BucketSections categories={data.categories} items={data.items} />
          )}
        </main>

        {data && wide && (
          <aside className="rpg-panel rpg-tl-side p-5" aria-labelledby="timeline-title">
            <h2 id="timeline-title" className="rpg-title mb-4 text-xl">
              Timeline
            </h2>
            {timeline}
          </aside>
        )}
      </div>
    </BlogShell>
  );
}

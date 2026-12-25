import { Link } from 'react-router-dom';
import PageShell from '../components/PageShell';
import Timeline from '../blog/Timeline';
import { formatDay, useBlog } from '../blog/useBlog';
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
  const posts = data?.posts ?? [];

  return (
    <PageShell title="Blog">
      {posts.length > 0 && <Timeline posts={posts} />}

      <section className="grid gap-4 px-4 pb-2 pt-8 text-center" aria-labelledby="blog-title">
        <h1 id="blog-title" className="rpg-headline">
          Blog
        </h1>
        <p className="rpg-bio">Trips, treks and the things I&apos;m trying, with photos.</p>
      </section>

      <main className="rpg-blog">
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
      </main>
    </PageShell>
  );
}

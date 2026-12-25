import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageShell from '../components/PageShell';
import { formatDates, useBlog } from '../blog/useBlog';
import Modal from '../components/Modal';
import type { BlogPhoto } from '../types';

function Lightbox({
  photos,
  index,
  onIndex,
  onClose,
}: {
  photos: BlogPhoto[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const photo = photos[index];
  const go = (step: number) => onIndex((index + step + photos.length) % photos.length);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // Once this photo is in, fetch its neighbours so Next and Previous are ready.
  const loadNeighbours = () => {
    for (const step of [1, -1]) {
      new Image().src = photos[(index + step + photos.length) % photos.length].url;
    }
  };

  return (
    <Modal title={photo.caption || `Photo ${index + 1}`} onClose={onClose} className="rpg-lightbox">
      <p className="text-sm text-muted" aria-live="polite">
        {index + 1} / {photos.length}
      </p>
      {/* The stage and caption keep their size, so the buttons never move. */}
      <div className="rpg-lightbox-stage">
        {photo.thumbUrl ? <img src={photo.thumbUrl} alt="" /> : <span>Loading photo…</span>}
        <img key={photo.url} src={photo.url} alt={photo.caption ?? ''} onLoad={loadNeighbours} />
      </div>
      {photos.some((item) => item.caption) && (
        <p className="rpg-lightbox-caption">{photo.caption}</p>
      )}
      {photos.length > 1 && (
        <div className="flex justify-between gap-3">
          <button type="button" className="rpg-btn" onClick={() => go(-1)}>
            <span aria-hidden="true">←</span> Previous
          </button>
          <button type="button" className="rpg-btn" onClick={() => go(1)}>
            Next <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </Modal>
  );
}

export default function BlogPostPage() {
  const { postId } = useParams();
  const { data, failed } = useBlog();
  const [open, setOpen] = useState<number>();
  const post = data?.posts.find((item) => item.id === postId);
  const photos = post?.photos ?? [];
  const coverThumb = photos.find((photo) => photo.url === post?.coverUrl)?.thumbUrl;
  // Shown in order of arrival while the full cover loads: tiny blur, then small copy.
  const placeholders = [coverThumb, post?.coverBlur].filter(Boolean);
  const paragraphs = (post?.body ?? '').split(/\n\s*\n/).filter((text) => text.trim());

  return (
    <PageShell title={post?.title ?? 'Blog'} back={{ to: '/blog', label: 'Back to all posts' }}>
      <main className="rpg-article">
        <Link to="/blog" className="rpg-link text-sm text-muted">
          ← All posts
        </Link>

        {!data && !failed && (
          <p className="text-muted" role="status">
            Loading…
          </p>
        )}
        {failed && (
          <p className="text-muted" role="alert">
            This post couldn&apos;t load. Please try again in a moment.
          </p>
        )}
        {data && !post && (
          <p className="text-muted">This post doesn&apos;t exist, or isn&apos;t published yet.</p>
        )}

        {post && (
          <article className="grid gap-6">
            <header className="grid gap-3">
              <p className="text-sm text-muted">
                {[formatDates(post), post.location].filter(Boolean).join(' · ')}
              </p>
              <h1 className="rpg-name">{post.title}</h1>
              {post.summary && <p className="text-lg text-muted">{post.summary}</p>}
            </header>

            {post.coverUrl && (
              <img
                className="rpg-article-cover"
                src={post.coverUrl}
                alt=""
                style={
                  placeholders.length
                    ? { backgroundImage: placeholders.map((url) => `url("${url}")`).join(', ') }
                    : undefined
                }
              />
            )}

            {paragraphs.length > 0 && (
              <div className="rpg-article-body">
                {paragraphs.map((text, i) => (
                  <p key={i}>{text.trim()}</p>
                ))}
              </div>
            )}

            {photos.length > 0 && (
              <section aria-labelledby="photos-title" className="grid gap-4">
                <h2 id="photos-title" className="rpg-title">
                  Photos
                </h2>
                <ul className="rpg-gallery">
                  {photos.map((photo, i) => (
                    <li key={photo.url}>
                      <button
                        type="button"
                        onClick={() => setOpen(i)}
                        aria-label={`Open photo ${i + 1}${photo.caption ? `: ${photo.caption}` : ''}`}
                      >
                        <img src={photo.thumbUrl ?? photo.url} alt="" loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>
        )}
      </main>

      {open !== undefined && photos[open] && (
        <Lightbox
          photos={photos}
          index={open}
          onIndex={setOpen}
          onClose={() => setOpen(undefined)}
        />
      )}
    </PageShell>
  );
}

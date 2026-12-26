import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon } from '../components/icons';
import PageShell from '../components/PageShell';
import { findMapsLink } from '../blog/mapsLink';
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
  const mapsUrl = findMapsLink(post?.mapsUrl);
  const photos = post?.photos ?? [];
  const cover = photos.find((photo) => photo.url === post?.coverUrl);
  const more = photos.filter((photo) => photo !== cover);
  // Shown in order of arrival while the full cover loads: tiny blur, then small copy.
  const placeholders = [cover?.thumbUrl, post?.coverBlur].filter(Boolean);
  const paragraphs = (post?.body ?? '').split(/\n\s*\n/).filter((text) => text.trim());

  // The cover opens like the other photos, and keeps its place among them.
  const opens = (photo: BlogPhoto) => {
    const index = photos.indexOf(photo);
    return {
      type: 'button' as const,
      onClick: () => setOpen(index),
      'aria-label': `Open photo ${index + 1}${photo.caption ? `: ${photo.caption}` : ''}`,
    };
  };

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
          <article className={`rpg-story ${cover ? 'has-cover' : ''}`}>
            <header className="grid gap-3">
              <p className="text-sm text-muted">
                {formatDates(post)}
                {(post.location || mapsUrl) && ' · '}
                {mapsUrl ? (
                  // The padding makes it easier to tap, the margin takes that room back.
                  <a
                    className="rpg-link -my-2 inline-flex items-baseline gap-1 py-2 text-accent"
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open in Google Maps"
                  >
                    <span className="relative top-0.5">
                      <Icon icon="googlemaps" name="Google Maps" />
                    </span>
                    {post.location || 'Google Maps'}
                  </a>
                ) : (
                  post.location
                )}
              </p>
              <h1 className="rpg-name">{post.title}</h1>
              {post.summary && <p className="text-lg text-muted">{post.summary}</p>}
            </header>

            {cover && (
              <button className="rpg-article-cover" {...opens(cover)}>
                <img
                  src={cover.url}
                  alt=""
                  style={
                    placeholders.length
                      ? { backgroundImage: placeholders.map((url) => `url("${url}")`).join(', ') }
                      : undefined
                  }
                />
              </button>
            )}

            {paragraphs.length > 0 && (
              <div className="rpg-article-body">
                {paragraphs.map((text, i) => (
                  <p key={i}>{text.trim()}</p>
                ))}
              </div>
            )}

            {more.length > 0 && (
              <ul className="rpg-gallery" aria-label="More photos">
                {more.map((photo) => (
                  <li key={photo.url}>
                    <button {...opens(photo)}>
                      <img src={photo.thumbUrl ?? photo.url} alt="" loading="lazy" />
                    </button>
                  </li>
                ))}
              </ul>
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

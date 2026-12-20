import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { BlogPost } from '../types';
import { formatDay } from './useBlog';

/**
 * Posts in date order along a horizontal line, oldest on the left. It starts
 * scrolled to the newest end. Each stop links to its post.
 */
export default function Timeline({ posts }: { posts: BlogPost[] }) {
  const list = useRef<HTMLOListElement>(null);
  const ordered = [...posts].sort((a, b) => a.date.localeCompare(b.date));

  useEffect(() => {
    const el = list.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [posts]);

  return (
    <nav className="rpg-htl-wrap" aria-label="Timeline">
      <ol ref={list} className="rpg-htl">
        {ordered.map((post) => (
          <li key={post.id}>
            <Link to={`/blog/${post.id}`} className="rpg-htl-stop">
              <span className="rpg-htl-date">{formatDay(post.date.slice(0, 7))}</span>
              <span className="rpg-pin" aria-hidden="true" />
              <span className="rpg-htl-title">{post.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

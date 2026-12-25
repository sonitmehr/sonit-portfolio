import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useReturning } from '../hooks/useScrollPlace';
import type { BlogPost } from '../types';
import { formatDates } from './useBlog';

// How far the line was swiped, for coming back from a post.
let swiped = 0;

/** Posts along a horizontal line in the order given: newest first, so the latest is on the left. */
export default function Timeline({ posts }: { posts: BlogPost[] }) {
  const line = useRef<HTMLOListElement>(null);
  const returning = useReturning();

  useLayoutEffect(() => {
    if (!returning) swiped = 0;
    line.current!.scrollLeft = swiped;
  }, [returning]);

  return (
    <nav className="rpg-htl-wrap" aria-label="Timeline">
      <ol
        ref={line}
        className="rpg-htl"
        onScroll={(e) => {
          swiped = e.currentTarget.scrollLeft;
        }}
      >
        {posts.map((post) => (
          <li key={post.id}>
            <Link to={`/blog/${post.id}`} className="rpg-htl-stop">
              <span className="rpg-htl-date">{formatDates(post)}</span>
              <span className="rpg-pin" aria-hidden="true" />
              <span className="rpg-htl-title">{post.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

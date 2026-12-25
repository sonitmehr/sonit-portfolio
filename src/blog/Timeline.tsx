import { Link } from 'react-router-dom';
import type { BlogPost } from '../types';
import { formatDay } from './useBlog';

/** Posts along a horizontal line in the order given: newest first, so the latest is on the left. */
export default function Timeline({ posts }: { posts: BlogPost[] }) {
  return (
    <nav className="rpg-htl-wrap" aria-label="Timeline">
      <ol className="rpg-htl">
        {posts.map((post) => (
          <li key={post.id}>
            <Link to={`/blog/${post.id}`} className="rpg-htl-stop">
              <span className="rpg-htl-date">{formatDay(post.date)}</span>
              <span className="rpg-pin" aria-hidden="true" />
              <span className="rpg-htl-title">{post.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

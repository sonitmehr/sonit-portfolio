import { useEffect, useState } from 'react';
import { loadFirebase } from '../track';

type Blog = Awaited<ReturnType<Awaited<ReturnType<typeof loadFirebase>>['fetchBlog']>>;

// Shared by the blog pages, so opening a post does not fetch everything again.
let request: Promise<Blog> | undefined;

export function useBlog() {
  const [data, setData] = useState<Blog>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    request ??= loadFirebase().then((firebase) => firebase.fetchBlog());
    request
      .then((result) => active && setData(result))
      .catch(() => {
        request = undefined;
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { data, failed };
}

/** True while the media query matches. */
export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/** "2026-03-14" -> "14 Mar 2026"; "2026-03" -> "Mar 2026". */
export function formatDay(value?: string) {
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(value ?? '');
  if (!match) return '';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3] ?? 1));
  return date.toLocaleDateString('en-GB', {
    day: match[3] ? 'numeric' : undefined,
    month: 'short',
    year: 'numeric',
  });
}

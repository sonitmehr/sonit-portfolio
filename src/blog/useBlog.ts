import { useEffect, useState } from 'react';
import { loadFirebase } from '../track';
import type { BlogPost } from '../types';

type Blog = Awaited<ReturnType<Awaited<ReturnType<typeof loadFirebase>>['fetchBlog']>>;

// Shared by the blog pages, so opening a post does not fetch everything again.
let request: Promise<Blog> | undefined;
// There from the first moment when coming back to a page, so it is tall enough to scroll to its old place.
let loaded: Blog | undefined;

export function useBlog() {
  const [data, setData] = useState(loaded);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    request ??= loadFirebase().then((firebase) => firebase.fetchBlog());
    request
      .then((result) => {
        loaded = result;
        if (active) setData(result);
      })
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

// Posts store days without a time. UTC keeps them the same day everywhere.
const days = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "13 Dec 2026", or "7–13 Dec 2026" when the post has an end date. */
export const formatDates = ({ date, endDate }: Pick<BlogPost, 'date' | 'endDate'>) =>
  days.formatRange(new Date(date), new Date(endDate || date));

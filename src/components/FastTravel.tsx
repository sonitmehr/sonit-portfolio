import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PublicPage } from '../firebase';
import { loadFirebase } from '../track';
import { whenIdle } from '../utils';
import Panel from './Panel';

const DEFAULTS: PublicPage[] = [
  {
    slug: 'travel',
    label: 'Travel',
    icon: '✈️',
    description: "Places I've been and dream destinations.",
    order: 1,
  },
  {
    slug: 'gaming',
    label: 'Gaming',
    icon: '🎮',
    description: 'My backlog, completions and trophies.',
    order: 2,
  },
  {
    slug: 'career',
    label: 'Career',
    icon: '🚀',
    description: 'Skills roadmap and milestones.',
    order: 3,
  },
  {
    slug: 'credit-cards',
    label: 'Card Collection',
    icon: '💳',
    description: 'My card collection.',
    order: 4,
  },
];

/** Links to the existing topic pages. Waits for config so disabled pages never flash. */
export default function FastTravel() {
  const [pages, setPages] = useState<PublicPage[]>([]);

  useEffect(() => {
    let active = true;
    const cancel = whenIdle(() => {
      loadFirebase()
        .then((firebase) => firebase.fetchPublicPages())
        .catch(() => [])
        .then((found) => active && setPages(found.length ? found : DEFAULTS));
    });
    return () => {
      active = false;
      cancel();
    };
  }, []);

  if (!pages.length) return null;
  return (
    <Panel id="travel" title="Fast Travel" note="More about me">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {pages.map((page) => (
          <li key={page.slug} className="flex">
            <Link
              to={`/${page.slug}`}
              className="rpg-gear-box"
              onClick={() => window.scrollTo(0, 0)}
            >
              <span className="text-2xl" aria-hidden="true">
                {page.icon}
              </span>
              <span className="font-semibold">{page.label}</span>
              <span className="text-sm text-muted">
                {page.description || DEFAULTS.find((d) => d.slug === page.slug)?.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

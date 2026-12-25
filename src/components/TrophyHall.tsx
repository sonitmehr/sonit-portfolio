import { Link } from 'react-router-dom';
import type { Trophy } from '../types';
import { issued, usableUrl } from '../utils';
import Panel from './Panel';

export default function TrophyHall({ trophies }: { trophies: Trophy[] }) {
  return (
    <Panel id="trophies" title="Trophy Hall" note="Achievements and awards">
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {trophies.map((trophy) => {
          const url = usableUrl(trophy.url);
          const icon = trophy.icon.startsWith('/') ? (
            <img src={trophy.icon} alt="" width={44} height={44} loading="lazy" />
          ) : (
            trophy.icon
          );
          return (
            <li key={trophy.id} className="rpg-trophy">
              <span className="rpg-trophy-icon" aria-hidden="true">
                {icon}
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold">
                  {trophy.page ? (
                    <Link className="rpg-link" to={trophy.page}>
                      {trophy.title}
                    </Link>
                  ) : url ? (
                    <a className="rpg-link" href={url} target="_blank" rel="noopener noreferrer">
                      {trophy.title}
                    </a>
                  ) : (
                    trophy.title
                  )}
                </h3>
                <p className="text-sm text-muted">{issued(trophy)}</p>
                <p className="mt-1 text-sm">{trophy.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

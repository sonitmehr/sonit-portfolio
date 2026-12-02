import type { Campaign } from '../types';
import { formatRange, newestFirst } from '../utils';
import Panel from './Panel';

const TYPES = { job: 'Job', education: 'Education', internship: 'Internship' };

export default function CampaignHistory({ campaign }: { campaign: Campaign[] }) {
  const entries = newestFirst(campaign);
  return (
    <Panel id="campaign" title="Campaign History" note="Work and education">
      <ol className="rpg-timeline">
        {entries.map((entry, index) => (
          <li key={entry.id}>
            <p className="text-sm text-accent">
              Chapter {entries.length - index}, {TYPES[entry.type]}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold">{entry.title}</h3>
            <p className="text-sm text-muted">
              {entry.org}, {formatRange(entry.start, entry.end)}
            </p>
            <ul className="mt-2 list-disc pl-5 leading-relaxed">
              {entry.highlights.map((highlight) => (
                <li key={highlight}>{highlight}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

import { useState } from 'react';
import Career from './Career/Career';
import type { EntryType } from './Career/entries';
import NetWorth from './NetWorth/NetWorth';
import Routines from './Routines';

const TABS = [
  ['routines', 'Routines'],
  ['net-worth', 'Net worth'],
  ['skill', 'Skills'],
  ['learning_goal', 'Goals'],
  ['milestone', 'Milestones'],
] as const;

type Tab = (typeof TABS)[number][0];

function Content({ tab }: { tab: Tab }) {
  if (tab === 'routines') return <Routines />;
  if (tab === 'net-worth') return <NetWorth />;
  return <Career type={tab satisfies EntryType} />;
}

/** Admin > Growth. */
export default function GrowthTracker() {
  const [tab, setTab] = useState<Tab>('routines');
  return (
    <div className="md md-stack">
      <nav className="md-tabs" aria-label="Parts of this page">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="md-tab"
            aria-current={tab === id || undefined}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      <Content tab={tab} />
    </div>
  );
}

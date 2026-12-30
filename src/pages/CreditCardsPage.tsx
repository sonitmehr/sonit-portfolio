import { useState } from 'react';
import CardTile from '../cards/CardTile';
import type { Card } from '../cards/cards';
import { useCards } from '../cards/useCards';
import PageShell from '../components/PageShell';
import Panel from '../components/Panel';
import { plural } from '../utils';

// Used until the admin saves this page in Admin > Page builder.
const DEFAULTS = {
  title: 'Card Collection',
  seoDescription:
    "The credit and debit cards in Sonit Mehrotra's collection, with their benefits and yearly fees.",
};

function Collection({ cards }: { cards: Card[] }) {
  // One card at a time is turned over, in both lists together.
  const [turnedId, setTurnedId] = useState<string>();

  if (!cards.length) {
    return (
      <p className="py-10 text-center text-muted">Nothing published here yet. Check back soon.</p>
    );
  }

  const lists = [
    { id: 'credit', title: 'Credit Cards', cards: cards.filter(({ debit }) => !debit) },
    { id: 'debit', title: 'Debit Cards', cards: cards.filter(({ debit }) => debit) },
  ].filter((list) => list.cards.length);

  return (
    <>
      {lists.map(({ id, title, cards }) => {
        const closed = cards.filter(({ status }) => status === 'Closed').length;
        return (
          <Panel
            key={id}
            id={id}
            title={title}
            note={`${plural(cards.length, 'card')}${closed ? `, ${closed} closed` : ''}`}
          >
            <ul className="rpg-ccs">
              {cards.map((card) => (
                <CardTile
                  key={card.id}
                  card={card}
                  turned={card.id === turnedId}
                  onTurn={() => setTurnedId(card.id === turnedId ? undefined : card.id)}
                />
              ))}
            </ul>
          </Panel>
        );
      })}
    </>
  );
}

export default function CreditCardsPage() {
  const { data, failed } = useCards();
  const settings = { ...DEFAULTS, ...data?.settings };
  const open = data && settings.enabled !== false;
  // The admin's own title stays private while the page is switched off.
  const title = (open && settings.title) || DEFAULTS.title;

  return (
    <PageShell
      title={title}
      heading={title}
      description={open ? settings.seoDescription || settings.description : undefined}
    >
      {open && settings.heroImageUrl && (
        <img className="rpg-page-image" src={settings.heroImageUrl} alt="" />
      )}
      <main className="rpg-blog rpg-wallet grid gap-6">
        {open ? (
          <Collection cards={data.cards} />
        ) : (
          <p className="py-10 text-center text-muted" role={failed ? 'alert' : 'status'}>
            {data
              ? 'This page isn’t public right now.'
              : failed
                ? 'The cards couldn’t load. Please try again in a moment.'
                : 'Loading…'}
          </p>
        )}
      </main>
    </PageShell>
  );
}

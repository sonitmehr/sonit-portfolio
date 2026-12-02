import type { Quest } from '../types';
import { formatDate, usableUrl } from '../utils';
import Panel from './Panel';
import QuestDiagram from './QuestDiagram';

interface Props {
  id: string;
  title: string;
  note?: string;
  quests: Quest[];
  onOpen: (id: string) => void;
}

export default function QuestLog({ id, title, note, quests, onOpen }: Props) {
  if (!quests.length) return null;
  const sorted = [...quests].sort((a, b) => a.order - b.order);
  // Legendary quests fill a row. So does the last card if it would sit alone.
  const unpaired = sorted.filter((quest) => quest.rarity !== 'legendary').length % 2;
  const wide = (quest: Quest, index: number) =>
    quest.rarity === 'legendary' || (unpaired && index === sorted.length - 1);
  return (
    <Panel id={id} title={title} note={note}>
      <ul className="grid gap-5 md:grid-cols-2">
        {sorted.map((quest, index) => (
          <li key={quest.id} className={wide(quest, index) ? 'flex md:col-span-2' : 'flex'}>
            <button
              type="button"
              className={`rpg-quest rarity-${quest.rarity}`}
              onClick={() => onOpen(quest.id)}
            >
              {usableUrl(quest.imageUrl) && (
                <img src={quest.imageUrl} alt="" loading="lazy" className="rpg-quest-image" />
              )}
              <span className="rpg-rarity">{quest.headline ? quest.title : quest.rarity}</span>
              <span className="rpg-quest-title">{quest.headline || quest.title}</span>
              <span className="leading-relaxed text-muted">{quest.summary}</span>
              {quest.diagram && <QuestDiagram diagram={quest.diagram} />}
              <span className="mt-auto flex justify-between gap-3 pt-3 text-sm">
                <span className="text-muted">{formatDate(quest.date)}</span>
                <span className="text-accent">Open quest</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

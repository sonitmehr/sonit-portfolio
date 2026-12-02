import type { InventoryItem, Quest } from '../types';
import { formatDate, usableUrl } from '../utils';
import { Icon } from './icons';
import Modal from './Modal';

interface Props {
  quest: Quest;
  inventory: InventoryItem[];
  onClose: () => void;
  onItem: (id: string) => void;
}

export default function QuestModal({ quest, inventory, onClose, onItem }: Props) {
  const tech = quest.tech
    .map((id) => inventory.find((item) => item.id === id))
    .filter((item): item is InventoryItem => Boolean(item));
  const live = usableUrl(quest.liveUrl);
  const repo = usableUrl(quest.repoUrl);

  return (
    <Modal title={quest.title} onClose={onClose} className={`rarity-${quest.rarity}`}>
      <p className="rpg-rarity">{quest.rarity}</p>
      <h2 className="rpg-title mt-1 pr-10">{quest.title}</h2>
      <p className="mt-1 text-sm text-muted">{formatDate(quest.date)}</p>
      {usableUrl(quest.imageUrl) && (
        <img src={quest.imageUrl} alt="" loading="lazy" className="rpg-quest-image mt-4" />
      )}
      <h3 className="rpg-subtitle mb-1 mt-6">Boss: the problem</h3>
      <p className="leading-relaxed">{quest.boss}</p>
      <h3 className="rpg-subtitle mb-1 mt-5">Strategy: what I did</h3>
      <p className="leading-relaxed">{quest.strategy}</p>
      <h3 className="rpg-subtitle mb-1 mt-5">Loot: the results</h3>
      <ul className="list-disc pl-5 leading-relaxed">
        {quest.loot.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {tech.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Tech used">
          {tech.map((item) => (
            <li key={item.id}>
              <button type="button" className="rpg-chip" onClick={() => onItem(item.id)}>
                <Icon icon={item.icon} name={item.name} /> {item.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(live || repo) && (
        <div className="mt-6 flex flex-wrap gap-3">
          {live && (
            <a
              className="rpg-btn rpg-btn-primary"
              href={live}
              target="_blank"
              rel="noopener noreferrer"
            >
              View live
            </a>
          )}
          {repo && (
            <a className="rpg-btn" href={repo} target="_blank" rel="noopener noreferrer">
              View code
            </a>
          )}
        </div>
      )}
    </Modal>
  );
}

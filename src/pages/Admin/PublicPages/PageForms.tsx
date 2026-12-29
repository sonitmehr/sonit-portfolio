import { useState } from 'react';
import EntryDialog from '../EntryDialog';
import { ImageField, TextArea, TextField } from '../fields';
import Icon from '../Icon';
import type { Page, PageTexts } from './pages';

/** The longest text that search engines show. */
const SEARCH_LENGTH = 160;

/** Addresses of the site that aren't pages of this list. */
const TAKEN = ['admin', 'blog', 'bucket-list', 'expense-tracker', 'login'];

/** A goal of the bucket list that visitors see on a page. */
export interface PublicGoal {
  id: string;
  title: string;
  routeSlug?: string | null;
  isPublic?: boolean;
  createdAt?: string;
}

interface EditProps {
  page: Page;
  goals: PublicGoal[];
  /** Also gets the goals that are taken off the page. */
  onSave: (texts: PageTexts, hidden: PublicGoal[]) => void;
  onClose: () => void;
}

/** Changes the texts of a page, and takes goals off it. */
export function EditPage({ page, goals, onSave, onClose }: EditProps) {
  const [texts, setTexts] = useState<PageTexts>({
    title: page.title,
    description: page.description,
    heroImageUrl: page.heroImageUrl,
    seoDescription: page.seoDescription,
  });
  const [hidden, setHidden] = useState<PublicGoal[]>([]);
  const shown = goals.filter((goal) => !hidden.some(({ id }) => id === goal.id));
  const field = (name: keyof PageTexts) => ({
    value: texts[name],
    onChange: (value: string) => setTexts({ ...texts, [name]: value }),
  });

  return (
    <EntryDialog
      title={`Edit ${page.label}`}
      action="Save"
      onSave={() => onSave(texts, hidden)}
      onClose={onClose}
    >
      <TextField label="Title" {...field('title')} />
      <TextArea label="Description" {...field('description')} rows={3} />
      <ImageField label="Address of the picture at the top" {...field('heroImageUrl')} />
      <TextArea
        label="Text for search engines"
        {...field('seoDescription')}
        rows={3}
        maxLength={SEARCH_LENGTH}
        hint={`${texts.seoDescription.length} of ${SEARCH_LENGTH} characters`}
      />
      <div>
        <h3>From the bucket list</h3>
        {shown.length ? (
          <ul className="md-list">
            {shown.map((goal) => (
              <li key={goal.id} className="md-row">
                <span className="md-row-text">{goal.title}</span>
                <button
                  type="button"
                  className="md-icon-btn pb-hide"
                  onClick={() => setHidden([...hidden, goal])}
                  aria-label={`Make ${goal.title} private`}
                >
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="md-note">No goal is public on this page.</p>
        )}
      </div>
    </EntryDialog>
  );
}

interface AddProps {
  pages: Page[];
  onAdd: (address: string) => void;
  onClose: () => void;
}

/** Adds a page with an address of its own. */
export function AddPage({ pages, onAdd, onClose }: AddProps) {
  const [text, setText] = useState('');
  const address = text.trim().toLowerCase().replace(/\s+/g, '-');
  const isTaken = TAKEN.includes(address) || pages.some(({ id }) => id === address);

  const findMistake = () => {
    if (isTaken) return 'There is a page with this address already.';
    return /^[a-z0-9-]*$/.test(address) ? '' : 'Use only letters, numbers and “-”.';
  };

  return (
    <EntryDialog
      title="Add a page"
      action="Add page"
      onSave={() => onAdd(address)}
      onClose={onClose}
    >
      <TextField
        label="Address"
        value={text}
        onChange={setText}
        placeholder="music"
        mistake={findMistake()}
        hint={`sonitmehrotra.com/${address || '…'}`}
        required
      />
    </EntryDialog>
  );
}

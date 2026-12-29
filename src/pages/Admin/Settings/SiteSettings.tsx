import { useEffect, useState, type FormEvent } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import { DEFAULT_CATEGORIES, type Categories } from '../categories';
import { TextField } from '../fields';
import Icon from '../Icon';
import Loading from '../Loading';
import { useNotice } from '../useNotice';
import './SiteSettings.css';

const COLORS = ['#4ECDC4', '#FF6B6B', '#FFD93D', '#6C5CE7', '#A8E6CF', '#FDA085'];
const NEW_ICON = '📌';

const LISTS: { id: keyof Categories; label: string }[] = [
  { id: 'bucketList', label: 'Bucket list' },
  { id: 'career', label: 'Skills and goals' },
];

const idOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '_');

/** The categories of the bucket list and of skills and goals. */
function CategoryLists({
  categories,
  onChange,
}: {
  categories: Categories;
  onChange: (categories: Categories) => void;
}) {
  const [list, setList] = useState<keyof Categories>('bucketList');
  const [icon, setIcon] = useState(NEW_ICON);
  const [name, setName] = useState('');
  const shown = categories[list];
  const isTaken = shown.some(({ id }) => id === idOf(name.trim()));

  const add = (event: FormEvent) => {
    event.preventDefault();
    const label = name.trim();
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    const added = { id: idOf(label), label, icon: icon.trim() || NEW_ICON, color, enabled: true };
    onChange({ ...categories, [list]: [...shown, added] });
    setName('');
    setIcon(NEW_ICON);
  };

  return (
    <section className="md-card" aria-labelledby="set-categories">
      <h2 id="set-categories">Categories</h2>
      <div className="md-actions" role="group" aria-label="Categories of">
        {LISTS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className="md-chip"
            aria-pressed={list === id}
            onClick={() => setList(id)}
          >
            {label} ({categories[id].length})
          </button>
        ))}
      </div>
      <ul className="md-list">
        {shown.map((category) => (
          <li key={category.id} className="md-row">
            <span className="md-row-text md-row-title">
              {category.icon} {category.label}
            </span>
            <button
              type="button"
              className="md-icon-btn set-remove"
              onClick={() =>
                onChange({ ...categories, [list]: shown.filter(({ id }) => id !== category.id) })
              }
              aria-label={`Remove ${category.label}`}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <form className="set-add" onSubmit={add}>
        <TextField label="Emoji" value={icon} onChange={setIcon} />
        <TextField
          label="New category"
          value={name}
          onChange={setName}
          placeholder="Books"
          mistake={isTaken ? 'There is a category with this name already.' : ''}
          required
        />
        <button type="submit" className="md-btn is-tonal">
          Add
        </button>
      </form>
    </section>
  );
}

/** Admin > Settings. Nothing changes before it is saved. */
export default function SiteSettings() {
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [saving, setSaving] = useState(false);
  const { notice, save } = useNotice();

  useEffect(() => {
    const load = async () => {
      const lists = (await getDoc(doc(db, 'config', 'categories'))).data();
      setCategories((all) => ({
        bucketList: lists?.bucketList ?? all.bucketList,
        career: lists?.career ?? all.career,
      }));
    };
    load().then(
      () => setState('ready'),
      (err) => {
        console.warn('Settings not loaded:', err);
        setState('failed');
      },
    );
  }, []);

  if (state !== 'ready') return <Loading failed={state === 'failed'} />;

  const saveAll = async () => {
    setSaving(true);
    const updatedAt = new Date().toISOString();
    await save(
      setDoc(doc(db, 'config', 'categories'), { ...categories, updatedAt }, { merge: true }),
      'Settings saved.',
    );
    setSaving(false);
  };

  return (
    <div className="md md-stack md-narrow">
      <CategoryLists categories={categories} onChange={setCategories} />
      <div className="md-actions">
        <button type="button" className="md-btn is-filled" disabled={saving} onClick={saveAll}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {notice}
    </div>
  );
}

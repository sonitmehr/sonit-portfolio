import { useState } from 'react';
import { hideGoal } from '../BucketList/goals';
import Icon from '../Icon';
import Loading from '../Loading';
import Switch from '../Switch';
import { useCollection } from '../useCollection';
import { useNotice } from '../useNotice';
import { AddPage, EditPage, type PublicGoal } from './PageForms';
import { addPage, listPages, savePage, type PageDoc } from './pages';
import './PublicPageBuilder.css';

/** Admin > Page builder. */
export default function PublicPageBuilder() {
  const { items: saved, failed } = useCollection<PageDoc>('publicPages');
  const { items: publicGoals = [] } = useCollection<PublicGoal>('publicShowcase');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string>();
  const { notice, save } = useNotice();

  if (!saved) return <Loading failed={failed} />;
  const pages = listPages(saved);
  const edited = pages.find(({ id }) => id === editingId);

  return (
    <div className="md md-stack md-narrow">
      <div className="md-head">
        <p className="md-note">
          Everyone can open the pages that are on, and the home page links to them.
        </p>
        <button type="button" className="md-btn pb-add" onClick={() => setAdding(true)}>
          <Icon name="add" />
          Add page
        </button>
      </div>
      <ul className="md-card pb-pages">
        {pages.map(({ id, label, icon, enabled }) => (
          <li key={id}>
            <Switch
              checked={enabled}
              onChange={(isOn) =>
                save(
                  savePage(pages, id, { enabled: isOn }),
                  isOn ? `${label} is on now.` : `${label} is off now.`,
                )
              }
              note={`/${id}`}
            >
              {icon} {label}
            </Switch>
            <button
              type="button"
              className="md-icon-btn"
              onClick={() => setEditingId(id)}
              aria-haspopup="dialog"
              aria-label={`Edit ${label}`}
            >
              <Icon name="edit" />
            </button>
          </li>
        ))}
      </ul>
      {edited && (
        <EditPage
          page={edited}
          goals={publicGoals
            .filter(({ routeSlug, isPublic }) => routeSlug === edited.id && isPublic !== false)
            .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))}
          onSave={(texts, hidden) =>
            save(
              Promise.all([
                savePage(pages, edited.id, texts),
                ...hidden.map(({ id }) => hideGoal(id)),
              ]),
              'Page saved.',
            )
          }
          onClose={() => setEditingId(undefined)}
        />
      )}
      {adding && (
        <AddPage
          pages={pages}
          onAdd={(address) => save(addPage(address), 'Page added. Switch it on when it is ready.')}
          onClose={() => setAdding(false)}
        />
      )}
      {notice}
    </div>
  );
}

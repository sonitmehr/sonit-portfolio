import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { findMapsLink } from '../../../blog/mapsLink';
import { deleteImage, uploadImage } from '../../../lib/storage';
import type { BlogPhoto } from '../../../types';
import { plural } from '../../../utils';
import DeleteQuestion from '../DeleteQuestion';
import { TextArea, TextField } from '../fields';
import FormDialog from '../FormDialog';
import Icon from '../Icon';
import Switch from '../Switch';
import { FULL, photoUrls, shrink, SMALL } from './photos';
import { savePost, type Draft, type Post } from './posts';

const NOT_A_PLACE =
  'This is not a link to a place on Google Maps. Open the place there, press Share and copy the link.';

const newDraft = (): Draft => ({
  title: '',
  date: new Date().toISOString().slice(0, 10),
  endDate: '',
  location: '',
  mapsUrl: '',
  summary: '',
  body: '',
  coverUrl: '',
  photos: [],
  isPublic: false,
});

/** Firebase's own messages are for developers. */
const explain = (err: unknown, what: string) =>
  /unauthorized|permission-denied/.test((err as { code?: string }).code ?? '')
    ? `${what} wasn’t allowed. Please sign out and in again.`
    : `${what} didn’t work. Please check your connection and try again.`;

interface PhotoProps {
  photo: BlogPhoto;
  number: number;
  isLast: boolean;
  isCover: boolean;
  onCaption: (caption: string) => void;
  onCover: () => void;
  onMove: (step: 1 | -1) => void;
  onRemove: () => void;
}

function Photo(props: PhotoProps) {
  const { photo, number, isLast, isCover, onCaption, onCover, onMove, onRemove } = props;
  return (
    <li className="bp-photo">
      <img src={photo.thumbUrl || photo.url} alt="" />
      <TextField
        label={`Caption of photo ${number}`}
        value={photo.caption ?? ''}
        onChange={onCaption}
      />
      <div className="bp-photo-actions">
        <label className="md-check">
          <input type="radio" name="cover" checked={isCover} onChange={onCover} />
          Cover
        </label>
        <button
          type="button"
          className="md-icon-btn"
          onClick={() => onMove(-1)}
          disabled={number === 1}
          aria-label={`Move photo ${number} to the front`}
        >
          <Icon name="arrowLeft" />
        </button>
        <button
          type="button"
          className="md-icon-btn"
          onClick={() => onMove(1)}
          disabled={isLast}
          aria-label={`Move photo ${number} to the back`}
        >
          <Icon name="arrowRight" />
        </button>
        <button
          type="button"
          className="md-icon-btn"
          onClick={onRemove}
          aria-label={`Remove photo ${number}`}
        >
          <Icon name="close" />
        </button>
      </div>
    </li>
  );
}

interface Props {
  /** Left out for a new one. */
  post?: Post;
  onSaved: (isPublic: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Writes, changes or deletes a post. */
export default function PostEditor({ post, onSaved, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<Draft>(() => ({ ...newDraft(), ...post }));
  const [uploading, setUploading] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState('');
  // Uploaded here, and removed from the saved post: cleaned up when it is closed or saved.
  const added = useRef(new Set<string>());
  const removed = useRef<string[]>([]);
  const isClosed = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { photos, coverUrl } = draft;
  const set = (part: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...part }));

  const upload = async (file: File) => {
    const url: string = await uploadImage(file, 'blog');
    // An upload can still be running when the editor is closed.
    if (isClosed.current) await deleteImage(url);
    else added.current.add(url);
    return url;
  };

  const addPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...event.target.files!];
    event.target.value = '';
    setProblem('');
    for (const [i, file] of files.entries()) {
      setUploading(`Uploading ${i + 1} of ${files.length}…`);
      try {
        const url = await upload(await shrink(file, FULL));
        const small = await shrink(file, SMALL);
        if (isClosed.current) return;
        // Unchanged when the photo is small already, or can't be resized.
        const thumbUrl = small === file ? '' : await upload(small);
        if (isClosed.current) return;
        setDraft((prev) => ({
          ...prev,
          coverUrl: prev.coverUrl || url,
          photos: [...prev.photos, { url, thumbUrl, caption: '' }],
        }));
      } catch (err) {
        console.warn('Upload failed:', err);
        if (isClosed.current) return;
        setProblem(explain(err, `Uploading ${file.name}`));
      }
    }
    setUploading('');
  };

  const removePhoto = (photo: BlogPhoto) => {
    const urls = photoUrls(photo);
    if (added.current.has(photo.url)) {
      urls.forEach((url) => {
        added.current.delete(url);
        deleteImage(url);
      });
    } else {
      removed.current.push(...urls);
    }
    const left = photos.filter(({ url }) => url !== photo.url);
    set({ photos: left, coverUrl: coverUrl === photo.url ? (left[0]?.url ?? '') : coverUrl });
  };

  const movePhoto = (index: number, step: 1 | -1) => {
    const moved = [...photos];
    [moved[index], moved[index + step]] = [moved[index + step], moved[index]];
    set({ photos: moved });
  };

  const save = async (event: FormEvent, close: () => void) => {
    event.preventDefault();
    setSaving(true);
    setProblem('');
    try {
      await savePost(post, draft);
      added.current.clear();
      removed.current.forEach((url) => deleteImage(url));
      onSaved(draft.isPublic);
      close();
    } catch (err) {
      console.warn('Post not saved:', err);
      setProblem(explain(err, 'Saving'));
      setSaving(false);
    }
  };

  const onClosed = () => {
    isClosed.current = true;
    added.current.forEach((url) => deleteImage(url));
    onClose();
  };

  return (
    <FormDialog
      title={post ? 'Edit post' : 'New post'}
      onClose={onClosed}
      wide={!deleting}
      guarded
      busy={saving}
    >
      {(close) =>
        deleting ? (
          <DeleteQuestion
            onKeep={() => setDeleting(false)}
            onDelete={() => {
              onDelete();
              close();
            }}
          >
            Delete “{post!.title}”
            {post!.photos?.length ? ` with its ${plural(post!.photos.length, 'photo')}` : ''}? This
            can’t be undone.
          </DeleteQuestion>
        ) : (
          <form className="md-form" onSubmit={(event) => save(event, close)}>
            <TextField
              id="post-title"
              label="Title"
              value={draft.title}
              onChange={(title) => set({ title })}
              placeholder="Three days in Coorg"
              required
            />
            <div className="md-pair">
              <TextField
                id="post-date"
                label="Start date"
                type="date"
                value={draft.date}
                onChange={(date) => set({ date })}
                required
              />
              <TextField
                id="post-end-date"
                label="End date (optional)"
                type="date"
                min={draft.date}
                value={draft.endDate}
                onChange={(endDate) => set({ endDate })}
                mistake={
                  draft.endDate && draft.endDate < draft.date
                    ? 'The end date is before the start date.'
                    : ''
                }
              />
            </div>
            <TextField
              id="post-location"
              label="Location"
              value={draft.location}
              onChange={(location) => set({ location })}
              placeholder="Kodagu, Karnataka"
            />
            <TextField
              id="post-maps"
              label="Google Maps link (optional)"
              inputMode="url"
              value={draft.mapsUrl}
              onChange={(mapsUrl) => set({ mapsUrl })}
              placeholder="https://maps.app.goo.gl/…"
              mistake={draft.mapsUrl.trim() && !findMapsLink(draft.mapsUrl) ? NOT_A_PLACE : ''}
              hint="Shown only inside the post. To get it, open the place in Google Maps, press Share and copy the link."
            />
            <TextArea
              id="post-summary"
              label="Summary"
              value={draft.summary}
              onChange={(summary) => set({ summary })}
              placeholder="One or two lines, shown on the post card"
            />
            <TextArea
              id="post-body"
              label="Story"
              rows={10}
              value={draft.body}
              onChange={(body) => set({ body })}
              placeholder="Leave a blank line between paragraphs"
            />
            <div className="md-actions">
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={addPhotos}
              />
              <button
                type="button"
                className="md-btn is-tonal"
                onClick={() => fileInput.current?.click()}
                disabled={saving || Boolean(uploading)}
              >
                <Icon name="add" />
                Add photos
              </button>
              <span className="md-note" role="status">
                {uploading}
              </span>
            </div>
            {photos.length > 0 && (
              <ul className="bp-photos">
                {photos.map((photo, i) => (
                  <Photo
                    key={photo.url}
                    photo={photo}
                    number={i + 1}
                    isLast={i === photos.length - 1}
                    isCover={photo.url === coverUrl}
                    onCaption={(caption) =>
                      set({ photos: photos.map((p) => (p === photo ? { ...p, caption } : p)) })
                    }
                    onCover={() => set({ coverUrl: photo.url })}
                    onMove={(step) => movePhoto(i, step)}
                    onRemove={() => removePhoto(photo)}
                  />
                ))}
              </ul>
            )}
            <Switch
              checked={draft.isPublic}
              onChange={(isPublic) => set({ isPublic })}
              note="Everyone can read it on the blog. Drafts are only here."
            >
              Published
            </Switch>
            {problem && (
              <p className="md-message is-failed" role="alert">
                {problem}
              </p>
            )}
            <div className="md-dialog-actions">
              {post && (
                <div className="md-dialog-more">
                  <button
                    type="button"
                    className="md-btn is-danger"
                    onClick={() => setDeleting(true)}
                    disabled={saving}
                  >
                    Delete
                  </button>
                </div>
              )}
              <button
                type="submit"
                className="md-btn is-filled"
                disabled={saving || Boolean(uploading)}
              >
                {saving ? 'Saving…' : draft.isPublic ? 'Publish' : 'Save draft'}
              </button>
            </div>
          </form>
        )
      }
    </FormDialog>
  );
}

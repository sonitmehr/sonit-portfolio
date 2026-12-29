import { useState } from 'react';
import { isSyncNote, toGame } from '../../../gaming/games';
import { DIFFICULTY_OPTIONS } from '../../../lib/difficulty';
import EntryDialog from '../EntryDialog';
import { ImageField, SelectField, TextArea, TextField } from '../fields';
import Switch from '../Switch';
import {
  PLATFORM_OPTIONS,
  PRIORITIES,
  STATUSES,
  statusOf,
  TROPHIES,
  type GameDetails,
  type TrackedGame,
} from './games';

const text = (value?: number | null) => (value ? String(value) : '');
const capitalise = (word: string) => word[0].toUpperCase() + word.slice(1);

interface Props {
  /** Left out for a new one. */
  game?: TrackedGame;
  onSave: (details: GameDetails) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Adds, changes or deletes a game. Status and visibility come first: a sync fills in the rest. */
export default function GameForm({ game, onSave, onDelete, onClose }: Props) {
  const notes = game?.personalNotes ?? '';
  const [form, setForm] = useState<GameDetails>({
    title: game?.title ?? '',
    platform: (game && toGame(game).platform) || 'steam',
    status: game ? statusOf(game) : 'in_progress',
    genre: game?.genre ?? '',
    coverArtUrl: game?.coverArtUrl ?? '',
    priority: game?.priority ?? 'medium',
    difficulty: game?.difficulty ?? 'moderate',
    playtimeHours: text(game?.playtimeHours),
    rating: text(game?.rating),
    achievementsUnlocked: text(game?.achievementsUnlocked),
    achievementsTotal: text(game?.achievementsTotal),
    platinum: text(game?.trophies?.platinum),
    gold: text(game?.trophies?.gold),
    silver: text(game?.trophies?.silver),
    bronze: text(game?.trophies?.bronze),
    personalNotes: isSyncNote(notes) ? '' : notes,
    isPublic: Boolean(game?.isPublic),
  });
  /** What a field needs to show and change one of the details. */
  const field = (name: Exclude<keyof GameDetails, 'isPublic'>) => ({
    value: form[name],
    onChange: (value: string) => setForm({ ...form, [name]: value }),
  });
  const count = { type: 'number', inputMode: 'numeric', min: 0, placeholder: '0' } as const;
  const isPsn = form.platform === 'psn';

  return (
    <EntryDialog
      title={game ? 'Edit game' : 'Add a game'}
      action={game ? 'Save' : 'Add game'}
      onSave={() => onSave(form)}
      question={
        game && (
          <>
            Delete “{game.title}”?
            {/^(steam|psn)_/.test(game.id) &&
              ' The next sync brings it back as a private game. To only hide it, switch off “Public”.'}
          </>
        )
      }
      onDelete={game && onDelete}
      onClose={onClose}
    >
      <TextField label="Title" {...field('title')} placeholder="Hollow Knight" required />
      <div className="md-pair">
        <SelectField label="Status" {...field('status')} options={STATUSES} />
        <SelectField label="Platform" {...field('platform')} options={PLATFORM_OPTIONS} />
      </div>
      <Switch
        checked={form.isPublic}
        onChange={(isPublic) => setForm({ ...form, isPublic })}
        note="Visitors can see it on /gaming."
      >
        Public
      </Switch>
      <div className="md-pair">
        <SelectField label="Priority" {...field('priority')} options={PRIORITIES} />
        <SelectField
          label="Difficulty"
          {...field('difficulty')}
          options={DIFFICULTY_OPTIONS.map(({ value, label }) => [value, label] as const)}
        />
      </div>
      <div className="md-pair">
        <TextField
          label="Hours played"
          {...field('playtimeHours')}
          {...count}
          inputMode="decimal"
          step="any"
        />
        <TextField
          label="Rating, 1 to 10"
          {...field('rating')}
          type="number"
          inputMode="decimal"
          min={1}
          max={10}
          step={0.1}
          placeholder="None"
        />
      </div>
      <div className="md-pair">
        <TextField
          label={isPsn ? 'Trophies earned' : 'Achievements'}
          {...field('achievementsUnlocked')}
          {...count}
        />
        <TextField label="Out of" {...field('achievementsTotal')} {...count} />
      </div>
      {(isPsn || TROPHIES.some((kind) => form[kind])) && (
        <div className="md-pair">
          {TROPHIES.map((kind) => (
            <TextField key={kind} label={capitalise(kind)} {...field(kind)} {...count} />
          ))}
        </div>
      )}
      <TextField label="Genre" {...field('genre')} placeholder="Action, adventure" />
      <ImageField label="Cover" {...field('coverArtUrl')} />
      <TextArea label="Notes" {...field('personalNotes')} />
    </EntryDialog>
  );
}

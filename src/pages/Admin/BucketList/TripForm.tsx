import { useState } from 'react';
import { tripLength } from '../../../blog/calendar';
import EntryDialog from '../EntryDialog';
import { TextArea, TextField } from '../fields';
import type { Trip, TripDetails } from './trips';

interface Props {
  /** The one to change. Without an id, what a new one starts with. */
  trip: Partial<Trip>;
  onSave: (details: TripDetails) => void;
  onDelete: () => void;
  onClose: () => void;
}

function findMistake({ date, endDate }: TripDetails) {
  if (!date || !endDate) return '';
  if (endDate < date) return 'The end date is before the start date.';
  // Most likely a wrong year, and the calendar would get hundreds of months.
  return tripLength({ date, endDate }) > 366 ? 'That is longer than a year.' : '';
}

/** Puts a trip or an event on the calendar, changes it or takes it off. */
export default function TripForm({ trip, onSave, onDelete, onClose }: Props) {
  const { id, title = '', date = '', endDate = '', location = '', note = '' } = trip;
  const [form, setForm] = useState<TripDetails>({ title, date, endDate, location, note });
  const set = (part: Partial<TripDetails>) => setForm({ ...form, ...part });

  return (
    <EntryDialog
      title={id ? `Edit ${title}` : 'Add to calendar'}
      action={id ? 'Save' : 'Add'}
      onSave={() =>
        onSave({
          title: form.title.trim(),
          date: form.date,
          endDate: form.endDate > form.date ? form.endDate : '',
          location: form.location.trim(),
          note: form.note.trim(),
        })
      }
      question={`Take “${title}” off your calendar? A goal or blog post that belongs to it stays.`}
      onDelete={id ? onDelete : undefined}
      onClose={onClose}
    >
      <TextField
        label="Title"
        value={form.title}
        onChange={(text) => set({ title: text })}
        placeholder="Three days in Coorg"
        required
      />
      <div className="md-pair">
        <TextField
          label="Start date"
          type="date"
          value={form.date}
          onChange={(day) => set({ date: day })}
          required
        />
        <TextField
          label="End date (optional)"
          type="date"
          min={form.date}
          value={form.endDate}
          onChange={(day) => set({ endDate: day })}
          mistake={findMistake(form)}
        />
      </div>
      <TextField
        label="Location"
        value={form.location}
        onChange={(text) => set({ location: text })}
        placeholder="Kodagu, Karnataka"
      />
      <TextArea
        label="Notes"
        value={form.note}
        onChange={(text) => set({ note: text })}
        hint="Only for you. They don’t go into a blog post."
      />
    </EntryDialog>
  );
}

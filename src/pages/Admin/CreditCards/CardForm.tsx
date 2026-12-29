import { useState } from 'react';
import { DIFFICULTY_OPTIONS } from '../../../lib/difficulty';
import EntryDialog from '../EntryDialog';
import { ImageField, SelectField, TextArea, TextField } from '../fields';
import Switch from '../Switch';
import { NETWORKS, STATUSES, TYPES, type Card, type CardDetails } from './cards';

interface Props {
  /** Left out for a new one. */
  card?: Card;
  onSave: (details: CardDetails) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** Adds, changes or deletes a card. */
export default function CardForm({ card, onSave, onDelete, onClose }: Props) {
  const [form, setForm] = useState<CardDetails>({
    cardName: card?.cardName ?? '',
    issuer: card?.issuer ?? '',
    network: card?.network ?? 'visa',
    cardType: card?.cardType ?? 'rewards',
    annualFee: String(card?.annualFee ?? ''),
    creditLimit: String(card?.creditLimit ?? ''),
    joiningDate: card?.joiningDate ?? '',
    status: card?.status ?? 'active',
    benefits: card?.benefits?.join(', ') ?? '',
    rewardPoints: String(card?.rewardPoints ?? ''),
    cashbackEarned: String(card?.cashbackEarned ?? ''),
    cardImageUrl: card?.cardImageUrl ?? '',
    difficulty: card?.difficulty ?? 'moderate',
    notes: card?.notes ?? '',
    isPublic: Boolean(card?.isPublic),
  });
  /** What a field needs to show and change one of the details. */
  const field = (name: Exclude<keyof CardDetails, 'isPublic'>) => ({
    value: form[name],
    onChange: (value: string) => setForm({ ...form, [name]: value }),
  });
  const number = { type: 'number', inputMode: 'numeric', min: 0, placeholder: '0' } as const;

  return (
    <EntryDialog
      title={card ? 'Edit card' : 'Add a card'}
      action={card ? 'Save' : 'Add card'}
      onSave={() => onSave(form)}
      question={card && `Delete “${card.cardName}”?`}
      onDelete={card && onDelete}
      onClose={onClose}
    >
      <TextField label="Name" {...field('cardName')} placeholder="HDFC Regalia Gold" required />
      <TextField label="Bank" {...field('issuer')} placeholder="HDFC Bank" />
      <div className="md-pair">
        <SelectField
          label="Network"
          {...field('network')}
          options={[['', 'Not known'], ...NETWORKS]}
        />
        <SelectField label="Type" {...field('cardType')} options={TYPES} />
      </div>
      <div className="md-pair">
        <TextField label="Yearly fee (₹)" {...field('annualFee')} {...number} />
        <TextField label="Limit (₹)" {...field('creditLimit')} {...number} />
      </div>
      <div className="md-pair">
        <TextField label="Reward points" {...field('rewardPoints')} {...number} />
        <TextField label="Cashback (₹)" {...field('cashbackEarned')} {...number} />
      </div>
      <div className="md-pair">
        <TextField label="Since" {...field('joiningDate')} type="date" />
        <SelectField label="Status" {...field('status')} options={STATUSES} />
      </div>
      <SelectField
        label="Difficulty"
        {...field('difficulty')}
        options={DIFFICULTY_OPTIONS.map(({ value, label }) => [value, label] as const)}
      />
      <TextField
        label="Benefits"
        {...field('benefits')}
        placeholder="Lounge access, 2X on dining"
        hint="Separate them with commas."
      />
      <ImageField label="Address of a picture" {...field('cardImageUrl')} />
      <TextArea label="Notes" {...field('notes')} />
      <Switch
        checked={form.isPublic}
        onChange={(isPublic) => setForm({ ...form, isPublic })}
        note="Visitors can then read everything above, also the limit, the points and the notes."
      >
        Public
      </Switch>
    </EntryDialog>
  );
}

import { formatDate } from '../utils';

/** A creditCards document. Older ones lack some of these, or have only one of two names. */
export interface StoredCard {
  id: string;
  cardName?: string;
  name?: string;
  issuer?: string;
  network?: string;
  status?: string;
  cardType?: string;
  annualFee?: number | string;
  joiningDate?: string;
  joinedDate?: string;
  /** A text has one per line. */
  benefits?: string[] | string;
  notes?: string;
  cardImageUrl?: string;
  imageUrl?: string;
  order?: number;
}

export interface Card {
  id: string;
  name: string;
  issuer: string;
  network: string;
  status: string;
  debit: boolean;
  picture: string;
  /** Names and values, only those that are known. */
  facts: string[][];
  benefits: string[];
  notes: string;
}

const NETWORKS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  rupay: 'RuPay',
  diners: 'Diners Club',
};

const MAX_BENEFITS = 4;

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function toCard(stored: StoredCard): Card {
  const { annualFee } = stored;
  const benefits = stored.benefits || [];
  const since = stored.joiningDate || stored.joinedDate;
  const hasFee = annualFee !== undefined && annualFee !== '';

  return {
    id: stored.id,
    name: stored.cardName || stored.name || 'Card',
    issuer: stored.issuer || '',
    network: NETWORKS[(stored.network || '').toLowerCase()] || '',
    status: capitalise(stored.status || 'active'),
    debit: stored.cardType === 'debit',
    picture: stored.cardImageUrl || stored.imageUrl || '',
    facts: [
      ['Type', capitalise(stored.cardType || '')],
      ['Annual fee', hasFee ? `₹${(Number(annualFee) || 0).toLocaleString('en-IN')}` : ''],
      ['Since', since ? formatDate(since) : ''],
    ].filter(([, value]) => value),
    benefits: (typeof benefits === 'string' ? benefits.split('\n') : benefits)
      .filter(Boolean)
      .slice(0, MAX_BENEFITS),
    notes: stored.notes || '',
  };
}

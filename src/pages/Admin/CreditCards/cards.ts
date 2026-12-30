import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import cache from '../../../lib/cache';
import { db } from '../../../lib/firebase';

export const NETWORKS = [
  ['visa', 'Visa'],
  ['mastercard', 'Mastercard'],
  ['amex', 'American Express'],
  ['rupay', 'RuPay'],
  ['diners', 'Diners Club'],
] as const;

export const TYPES = [
  ['rewards', 'Rewards'],
  ['travel', 'Travel'],
  ['cashback', 'Cashback'],
  ['premium', 'Premium'],
  ['secured', 'Secured'],
  ['business', 'Business'],
  ['debit', 'Debit'],
] as const;

export const STATUSES = [
  ['active', 'Active'],
  ['approved', 'Approved'],
  ['applied', 'Applied'],
  ['closed', 'Closed'],
] as const;

/** A creditCards document. Visitors can read all of it once isPublic is set. */
export interface Card {
  id: string;
  cardName: string;
  issuer?: string;
  network?: string;
  cardType?: string;
  annualFee?: number;
  creditLimit?: number;
  joiningDate?: string;
  status?: string;
  benefits?: string[];
  rewardPoints?: number;
  cashbackEarned?: number;
  cardImageUrl?: string;
  difficulty?: string;
  isPublic?: boolean;
  notes?: string;
  createdAt?: { seconds: number } | null;
}

/** What can be typed in. Numbers and the list of benefits are text until they are saved. */
export type CardDetails = Record<
  | 'cardName'
  | 'issuer'
  | 'network'
  | 'cardType'
  | 'annualFee'
  | 'creditLimit'
  | 'joiningDate'
  | 'status'
  | 'benefits'
  | 'rewardPoints'
  | 'cashbackEarned'
  | 'cardImageUrl'
  | 'difficulty'
  | 'notes',
  string
> & { isPublic: boolean };

/** This browser remembers the public page for an hour. */
const forgetPage = () => cache.clear('topic-credit-cards');

/** Saves a new card, or changes the one with this id. */
export async function saveCard(id: string | undefined, details: CardDetails) {
  const cardId = id ?? `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const name = details.cardName.trim();
  const { joiningDate, cardImageUrl } = details;
  await setDoc(
    doc(db, 'creditCards', cardId),
    {
      // The public page and the admin know some fields by different names.
      name,
      cardName: name,
      joinedDate: joiningDate,
      joiningDate,
      imageUrl: cardImageUrl,
      cardImageUrl,
      issuer: details.issuer.trim(),
      network: details.network,
      cardType: details.cardType,
      annualFee: Number(details.annualFee) || 0,
      creditLimit: Number(details.creditLimit) || 0,
      rewardPoints: Number(details.rewardPoints) || 0,
      cashbackEarned: Number(details.cashbackEarned) || 0,
      status: details.status,
      benefits: details.benefits
        .split(',')
        .map((benefit) => benefit.trim())
        .filter(Boolean),
      difficulty: details.difficulty,
      isPublic: details.isPublic,
      notes: details.notes.trim(),
      updatedAt: serverTimestamp(),
      ...(!id && { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
  forgetPage();
}

export async function setPublic(id: string, isPublic: boolean) {
  await updateDoc(doc(db, 'creditCards', id), { isPublic, updatedAt: serverTimestamp() });
  forgetPage();
}

export async function deleteCard(id: string) {
  await deleteDoc(doc(db, 'creditCards', id));
  forgetPage();
}

import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../../../lib/firebase';
import type { Range, Stock } from '../../../../functions/stocks/rules.mjs';
import { callFunction } from '../Growth/useGrowth';

export type { Range, Stock };

export interface Price {
  /** Left out until there was a first price. */
  price?: number;
  previousClose?: number | null;
  /** When it was traded at this price. */
  at?: string;
  /** Yahoo sent none at the last check. */
  missing: boolean;
}

/** What the price check found, in stockWatch/prices. */
interface Prices {
  checkedAt?: string;
  error?: string | null;
  prices?: Record<string, Price>;
}

/** The connected email, in stockWatch/email. */
export interface Email {
  address?: string;
  error?: string | null;
}

export interface Found {
  symbol: string;
  name: string;
  exchange: string;
  price: number;
}

const stockDoc = (id: string) => doc(db, 'stocks', id);

export const addStock = (stock: Omit<Stock, 'id'>) =>
  setDoc(doc(collection(db, 'stocks')), { ...stock, createdAt: serverTimestamp() });

export const changeStock = (id: string, change: Range & { note: string }) =>
  updateDoc(stockDoc(id), { ...change });

export const deleteStock = (id: string) => deleteDoc(stockDoc(id));

/** Runs one of the cloud functions in functions/stocks. */
async function call<Answer>(name: string, data = {}) {
  const { error, ...answer } = await callFunction<Answer & { error?: string | null }>(name, data);
  if (error) throw new Error(error);
  return answer as Answer;
}

export const findStocks = async (text: string) =>
  (await call<{ stocks: Found[] }>('findStocks', { text })).stocks;

export const refreshPrices = () => call('refreshStockPrices');

export const connectEmail = (address: string, password: string) =>
  call('saveStockEmail', { address, password });

/** Everything the page shows, kept up to date. */
export function useStocks() {
  const [stocks, setStocks] = useState<Stock[]>();
  const [watch, setWatch] = useState<Prices>({});
  const [email, setEmail] = useState<Email>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    const fail = () => setProblem('Your stocks couldn’t be loaded. Please try again later.');
    const stops = [
      onSnapshot(
        collection(db, 'stocks'),
        ({ docs }) => setStocks(docs.map((d) => ({ ...d.data(), id: d.id }) as Stock)),
        fail,
      ),
      onSnapshot(doc(db, 'stockWatch', 'prices'), (s) => setWatch(s.data() ?? {}), fail),
      onSnapshot(doc(db, 'stockWatch', 'email'), (s) => setEmail(s.data() ?? {}), fail),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);

  /** Shows a message when something can't be saved. */
  const save = useCallback((write: Promise<unknown>) => {
    setProblem(undefined);
    write.catch(() => setProblem('That couldn’t be saved. Please try again.'));
  }, []);

  return { stocks, watch, email, problem, save };
}

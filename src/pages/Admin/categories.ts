import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

export interface Category {
  id: string;
  label: string;
  /** An emoji. */
  icon: string;
  color?: string;
  enabled?: boolean;
}

/** The two lists in config/categories, edited in Admin > Settings. "career" is for Growth. */
export interface Categories {
  bucketList: Category[];
  career: Category[];
}

/** Used until something is saved. */
export const DEFAULT_CATEGORIES: Categories = {
  bucketList: [
    { id: 'places', label: 'Places to Visit', icon: '🗺️', color: '#4ECDC4', enabled: true },
    { id: 'gaming', label: 'Gaming Backlog', icon: '🎮', color: '#FF6B6B', enabled: true },
    {
      id: 'personal_growth',
      label: 'Personal Growth',
      icon: '🌱',
      color: '#95E1D3',
      enabled: true,
    },
    { id: 'credit_cards', label: 'Card Collection', icon: '💳', color: '#FFD93D', enabled: true },
  ],
  career: [
    { id: 'frontend', label: 'Frontend', icon: '🖥️', color: '#6C5CE7' },
    { id: 'system_design', label: 'System Design', icon: '🏗️', color: '#FDCB6E' },
    { id: 'dsa', label: 'Data Structures', icon: '🧮', color: '#E17055' },
    { id: 'cloud', label: 'Cloud', icon: '☁️', color: '#74B9FF' },
  ],
};

export function useCategories(list: keyof Categories) {
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES[list]);
  useEffect(() => {
    getDoc(doc(db, 'config', 'categories')).then(
      (snapshot) => {
        const saved = snapshot.data()?.[list] as Category[] | undefined;
        if (saved?.length) setCategories(saved);
      },
      (err) => console.warn('Using the default categories:', err),
    );
  }, [list]);
  return categories;
}

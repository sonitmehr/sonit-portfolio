import type { IconName } from './Icon';

export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
}

/** The admin pages in the order of the menu. */
export const navItems: NavItem[] = [
  { path: '/admin/growth', label: 'Growth', icon: 'plant' },
  { path: '/admin/bucket-list', label: 'Bucket list', icon: 'checklist' },
  { path: '/admin/blog', label: 'Blog', icon: 'article' },
  { path: '/admin/gaming', label: 'Gaming', icon: 'controller' },
  { path: '/admin/stocks', label: 'Stocks', icon: 'trend' },
  { path: '/admin/credit-cards', label: 'Cards', icon: 'card' },
  { path: '/expense-tracker', label: 'Expenses', icon: 'receipt' },
  { path: '/admin/resume', label: 'Resume', icon: 'document' },
  { path: '/admin/public-pages', label: 'Page builder', icon: 'page' },
  { path: '/admin/settings', label: 'Settings', icon: 'settings' },
];

/** The bar at the bottom of a phone has room for these. The others are under "More". */
export const barItems = navItems.slice(0, 4);
export const moreItems = navItems.slice(4);
export const more: NavItem = { path: '/admin/more', label: 'More', icon: 'more' };

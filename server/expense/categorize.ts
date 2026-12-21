/// <reference types="node" />
// Gives every transaction a spending category. In order of priority:
//   1. a category you picked for that transaction
//   2. a category you picked for its payee
//   3. a transfer between your own accounts: the same reference number and
//      amount leaving one account and arriving in another, or your own name
//      in the description
//   4. keyword rules below
//   5. UPI person-to-person payments, then "Other"
import { createHash } from 'node:crypto';
import type { CategoryId } from '../../src/expense/categories';
import type {
  CategorizedTransaction,
  CategorySettings,
  SourceKind,
  Transaction,
} from '../../src/expense/types';

export interface CategoryStore extends CategorySettings {
  /** Category picked for one transaction, by its key. */
  overrides: Record<string, CategoryId>;
}

interface Rule {
  category: CategoryId;
  /** Lower case. Matched with spaces removed, because statements wrap words mid-way ("PE TROL").
   * A keyword starting with "=" must be a whole word in the original text instead. */
  keywords: string[];
  direction?: 'debit' | 'credit';
  sourceKind?: SourceKind;
  /** Skip UPI payments, whose free-text note ("charge", "rent") the payer typed. */
  notUpi?: boolean;
}

const RULES: Rule[] = [
  // Paying a credit card bill from a bank account, and the card seeing that payment.
  {
    category: 'card_payment',
    direction: 'debit',
    sourceKind: 'bank',
    keywords: ['credclub', 'cred.club', 'creditcard', 'ccpayment', 'cardbill', '=bbps'],
  },
  {
    category: 'card_payment',
    direction: 'credit',
    sourceKind: 'credit_card',
    keywords: ['paymentreceived', 'thankyou', '=bbps', 'autopay', '=payment'],
  },
  {
    category: 'investments',
    keywords: [
      'groww',
      'indmoney',
      'indstocks',
      'zerodha',
      'upstox',
      'kuvera',
      'paytmmoney',
      'smallcase',
      'mutualfund',
      '=sip',
      '=nps',
      '=ppf',
      'angelone',
      'kotaksecurities',
      'gullak',
      'digitalgold',
      'etmoney',
      'scripbox',
      'coinbyzerodha',
    ],
  },
  { category: 'salary', direction: 'credit', keywords: ['salary', 'payroll', '=sal'] },
  {
    category: 'interest',
    direction: 'credit',
    keywords: ['interest', 'int.pd', 'dividend', 'ach-cr', 'nach-cr'],
  },
  {
    category: 'refund',
    direction: 'credit',
    keywords: ['refund', 'reversal', 'cashback', 'reward', 's.cred@', '/cred/', 'credpower'],
  },
  {
    category: 'fees',
    notUpi: true,
    keywords: [
      'charge',
      'smsalert',
      'sms_alert',
      'annualfee',
      'latefee',
      'penalty',
      '=gst',
      '=amc',
    ],
  },
  { category: 'cash', direction: 'debit', keywords: ['=atm', 'cwdr', 'cashwithdrawal', '=nwd'] },
  {
    category: 'fuel',
    keywords: [
      'petrol',
      'diesel',
      '=fuel',
      'fuels',
      'hpcl',
      'bpcl',
      'iocl',
      'indianoil',
      '=shell',
      'fillingstation',
    ],
  },
  {
    category: 'travel',
    keywords: [
      'irctc',
      'makemytrip',
      'goibibo',
      'cleartrip',
      'ixigo',
      'indigo',
      'airindia',
      'vistara',
      'akasa',
      'spicejet',
      'paytmtravel',
      '=oyo',
      'airbnb',
      'booking.com',
      'agoda',
      'yatra',
      'redbus',
      'abhibus',
    ],
  },
  {
    category: 'transport',
    keywords: [
      '=bmtc',
      '=ksrtc',
      'uber',
      '=ola',
      'olacabs',
      'rapido',
      'nammametro',
      'bmrcl',
      '=metro',
      'tollplaza',
      'fastag',
      'parking',
      'yulu',
      'bounce',
    ],
  },
  {
    category: 'food',
    keywords: [
      'swiggy',
      'zomato',
      'dineout',
      'eatsure',
      'domino',
      'mcdonald',
      '=kfc',
      'burgerking',
      'pizza',
      'starbucks',
      'chaayos',
      'thirdwave',
      'bluetokai',
      '=cafe',
      'restaurant',
      'biryani',
      'bakery',
      '=food',
      'foods',
      'dhaba',
      'eatery',
      'canteen',
      'kitchen',
      'juice',
      'sweets',
    ],
  },
  {
    category: 'groceries',
    keywords: [
      'bigbasket',
      'blinkit',
      'zepto',
      'instamart',
      'dmart',
      'd-mart',
      'grofers',
      'jiomart',
      'moreretail',
      'ratnadeep',
      'naturesbasket',
      'supermarket',
      'villagemarket',
      'grocery',
      'kirana',
      'provision',
    ],
  },
  {
    category: 'shopping',
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      '=ajio',
      'nykaa',
      'meesho',
      'decathlon',
      'croma',
      'reliancedigital',
      '=ikea',
      'lenskart',
      'tatacliq',
      'snapdeal',
      'firstcry',
      'uniqlo',
      'westside',
      'pantaloons',
      'lifestyle',
      'trends',
    ],
  },
  {
    category: 'bills',
    keywords: [
      'airtel',
      '=jio',
      'vodafone',
      'bescom',
      'electricity',
      'broadband',
      'actfibernet',
      'hathway',
      'tataplay',
      '=dth',
      'recharge',
      'bwssb',
      'postpaid',
      'prepaid',
      'gasbill',
      'indane',
    ],
  },
  {
    category: 'rent',
    keywords: ['=rent', 'nobroker', 'coliving', '=pg', 'housing', 'maintenance', 'society'],
  },
  {
    category: 'health',
    keywords: [
      'pharmacy',
      'apollo',
      '=1mg',
      'pharmeasy',
      'medplus',
      'netmeds',
      'hospital',
      'clinic',
      'practo',
      'diagnostic',
      'dental',
      'cult.fit',
      'cultfit',
      '=gym',
      'medical',
    ],
  },
  {
    category: 'entertainment',
    keywords: [
      'netflix',
      'spotify',
      'primevideo',
      'hotstar',
      'youtube',
      'bookmyshow',
      '=pvr',
      '=inox',
      'steam',
      'playstation',
      'apple.com',
      'googleplay',
      '=xbox',
      'sonyliv',
      '=zee5',
      'jiocinema',
      'audible',
      'kindle',
    ],
  },
  {
    category: 'vehicle',
    keywords: [
      'motors',
      'maruti',
      'hyundai',
      'servicestation',
      'carwash',
      '=tyre',
      '=tyres',
      'automobile',
      'automotive',
    ],
  },
];

const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function keywordHit(description: string, keyword: string) {
  if (keyword.startsWith('=')) {
    return new RegExp(`(^|[^a-z0-9])${escape(keyword.slice(1))}([^a-z0-9]|$)`, 'i').test(
      description,
    );
  }
  return compact(description).includes(keyword);
}

/** Reference numbers (10+ digits) in a description, used to pair a transfer's two sides. */
const refs = (description: string) => description.match(/\d{10,}/g) ?? [];

const SELF_WORDS = /self (fund )?transfer|own account|to self\b/i;

/** "UPI/P2M/123456789012/Groww Inv/ICICI Ban/..." → "Groww Inv". */
export function merchantOf(description: string): string {
  const d = description.replace(/\s+/g, ' ').trim();
  const parts = d.split(/\s*\/\s*/);
  if (parts.length >= 3) {
    const ref = parts.findIndex((p) => /^[a-z]{0,6}\d{9,}$/i.test(p));
    if (ref >= 0) {
      const name = parts
        .slice(ref + 1)
        .find((p) => p && !/^(cr|dr|p2a|p2m)$/i.test(p) && !/^[\d\s-]+$/.test(p));
      if (name) return tidy(name);
    }
  }
  const ach = d.match(/^(?:ACH|NACH)-(?:CR|DR)-([^-]+)/i);
  if (ach) return tidy(ach[1]);
  // Card and other descriptions: drop reference-like words and keep the first few.
  const words = d
    .split(/[\s/]+|\s-|-\s|(?<=^IMPS)-/i)
    .map((w) => w.replace(/^[-*]+|[-*]+$/g, ''))
    .filter((w) => /\p{L}/u.test(w) && !/\d{4,}/.test(w));
  return tidy(words.slice(0, 4).join(' ') || 'Unknown');
}

function tidy(name: string) {
  return name
    .replace(/[^\p{L}\p{N}&.'\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

/**
 * A stable id from the transaction's own fields. `occurrence` tells apart
 * identical rows, such as two equal transfers on the same day.
 */
export function transactionKey(t: Transaction, occurrence = 0) {
  return createHash('sha1')
    .update(
      [t.source, t.date, t.amount.toFixed(2), t.direction, t.description, occurrence].join('|'),
    )
    .digest('hex')
    .slice(0, 16);
}

export function categorize(
  txns: Transaction[],
  kindOf: (source: string) => SourceKind,
  store: CategoryStore,
): CategorizedTransaction[] {
  const selfNames = store.selfNames.map(compact).filter((n) => n.length >= 4);

  // Pair transfers: a debit and a credit with the same amount and a shared reference number.
  const paired = new Set<Transaction>();
  const byRef = new Map<string, Transaction[]>();
  for (const t of txns)
    for (const r of refs(t.description)) byRef.set(r, [...(byRef.get(r) ?? []), t]);
  for (const group of byRef.values()) {
    for (const d of group.filter((t) => t.direction === 'debit')) {
      const c = group.find(
        (t) => t.direction === 'credit' && t !== d && Math.abs(t.amount - d.amount) < 0.005,
      );
      if (c) {
        paired.add(d);
        paired.add(c);
      }
    }
  }

  const seen = new Map<string, number>();
  return txns.map((t) => {
    const base = transactionKey(t);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    const key = occurrence ? transactionKey(t, occurrence) : base;
    const merchant = merchantOf(t.description);
    const pick = (category: CategoryId, categoryBy: string): CategorizedTransaction => ({
      ...t,
      key,
      merchant,
      category,
      categoryBy,
    });

    const own = store.overrides[key];
    if (own) return pick(own, 'Picked by you');
    const byMerchant = store.merchantRules[merchant.toUpperCase()];
    if (byMerchant) return pick(byMerchant, `Your choice for ${merchant}`);
    if (paired.has(t))
      return pick('self_transfer', 'Same amount and reference in two of your accounts');
    const kind = kindOf(t.source);
    if (kind === 'bank') {
      if (SELF_WORDS.test(t.description)) return pick('self_transfer', 'Says self transfer');
      if (selfNames.some((n) => compact(t.description).includes(n))) {
        return pick('self_transfer', 'Your own name is in the description');
      }
    }

    for (const rule of RULES) {
      if (rule.direction && rule.direction !== t.direction) continue;
      if (rule.sourceKind && rule.sourceKind !== kind) continue;
      if (rule.notUpi && /^UPI\b/i.test(t.description)) continue;
      const hit = rule.keywords.find((k) => keywordHit(t.description, k));
      if (hit) return pick(rule.category, `Keyword "${hit.replace(/^=/, '')}"`);
    }

    if (/\/P2A\//i.test(t.description)) {
      return t.direction === 'debit'
        ? pick('people', 'UPI payment to a person')
        : pick('received', 'UPI payment from a person');
    }
    return t.direction === 'debit'
      ? pick('other', 'No rule matched')
      : pick('other_income', 'No rule matched');
  });
}

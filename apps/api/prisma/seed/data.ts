import type { CategoryKind } from '../../src/generated/prisma/client.js';

export const BASE_CURRENCIES = [
  { code: 'BDT', name: 'Bangladeshi Taka', minorUnits: 2 },
  { code: 'USD', name: 'US Dollar', minorUnits: 2 },
  { code: 'EUR', name: 'Euro', minorUnits: 2 },
  { code: 'GBP', name: 'Pound Sterling', minorUnits: 2 },
  { code: 'SAR', name: 'Saudi Riyal', minorUnits: 2 },
  { code: 'AED', name: 'UAE Dirham', minorUnits: 2 },
  { code: 'MYR', name: 'Malaysian Ringgit', minorUnits: 2 },
  { code: 'PKR', name: 'Pakistani Rupee', minorUnits: 2 },
] as const;

export const BASE_CATEGORIES: ReadonlyArray<{
  slug: string;
  name: string;
  kind: CategoryKind;
  sortOrder: number;
}> = [
  { slug: 'salary', name: 'Salary', kind: 'INCOME', sortOrder: 10 },
  { slug: 'business', name: 'Business', kind: 'INCOME', sortOrder: 20 },
  { slug: 'gifts-received', name: 'Gifts received', kind: 'INCOME', sortOrder: 30 },
  { slug: 'housing', name: 'Housing', kind: 'EXPENSE', sortOrder: 100 },
  { slug: 'food', name: 'Food & groceries', kind: 'EXPENSE', sortOrder: 110 },
  { slug: 'transport', name: 'Transport', kind: 'EXPENSE', sortOrder: 120 },
  { slug: 'utilities', name: 'Utilities', kind: 'EXPENSE', sortOrder: 130 },
  { slug: 'health', name: 'Health', kind: 'EXPENSE', sortOrder: 140 },
  { slug: 'education', name: 'Education', kind: 'EXPENSE', sortOrder: 150 },
  { slug: 'family-support', name: 'Family support', kind: 'EXPENSE', sortOrder: 160 },
  { slug: 'charity', name: 'Charity', kind: 'EXPENSE', sortOrder: 170 },
  { slug: 'savings', name: 'Savings', kind: 'EXPENSE', sortOrder: 180 },
];

/** Sample rows for development/staging only. */
export const DEMO_CATEGORIES = [
  { slug: 'demo-coffee', name: 'Demo: Coffee', kind: 'EXPENSE', sortOrder: 900 },
  { slug: 'demo-books', name: 'Demo: Books', kind: 'EXPENSE', sortOrder: 910 },
] as const;

import type { Category, CategoryRule, CategoryType } from '@/types/database';

interface DefaultRule {
  categoryName: string;
  keywords: string[];
}

const DEFAULT_CATEGORY_RULES: DefaultRule[] = [
  {
    categoryName: 'Food',
    keywords: [
      'swiggy',
      'zomato',
      'restaurant',
      'cafe',
      'coffee',
      'starbucks',
      'dominos',
      'mcdonald',
      'kfc',
      'pizza',
      'bakery',
      'grocery',
      'groceries',
      'bigbasket',
      'blinkit',
      'zepto',
      'instamart',
      'dmart',
      'supermarket',
      'food',
    ],
  },
  {
    categoryName: 'Transport',
    keywords: [
      'uber',
      'ola',
      'rapido',
      'metro',
      'irctc',
      'railway',
      'rail',
      'flight',
      'indigo',
      'air india',
      'petrol',
      'diesel',
      'fuel',
      'hpcl',
      'bpcl',
      'iocl',
      'fastag',
      'toll',
      'parking',
      'cab',
      'transport',
    ],
  },
  {
    categoryName: 'Shopping',
    keywords: [
      'amazon',
      'flipkart',
      'myntra',
      'ajio',
      'nykaa',
      'meesho',
      'ikea',
      'decathlon',
      'mall',
      'shopping',
    ],
  },
  {
    categoryName: 'Rent',
    keywords: ['rent', 'landlord', 'lease', 'nobroker'],
  },
  {
    categoryName: 'Salary',
    keywords: [
      'salary',
      'payroll',
      'credited by employer',
      'wages',
      'stipend',
      'paycheck',
    ],
  },
  {
    categoryName: 'Bills',
    keywords: [
      'electricity',
      'water bill',
      'gas bill',
      'bescom',
      'tata power',
      'recharge',
      'airtel',
      'jio',
      'vodafone',
      'bsnl',
      'broadband',
      'fibernet',
      'wifi',
      'internet',
      'postpaid',
      'prepaid',
      'dth',
      'tata play',
      'utility',
      'insurance',
      'bill',
    ],
  },
  {
    categoryName: 'Entertainment',
    keywords: [
      'netflix',
      'spotify',
      'prime video',
      'hotstar',
      'disney',
      'youtube',
      'bookmyshow',
      'pvr',
      'inox',
      'cinema',
      'movie',
      'steam',
      'playstation',
      'entertainment',
    ],
  },
  {
    categoryName: 'Health',
    keywords: [
      'pharmacy',
      'pharmeasy',
      '1mg',
      'apollo',
      'medplus',
      'netmeds',
      'hospital',
      'clinic',
      'doctor',
      'diagnostic',
      'medical',
      'dental',
      'health',
    ],
  },
];

function findCategoryByName(
  categories: Category[],
  name: string,
  preferredType: CategoryType
): Category | undefined {
  const lower = name.toLowerCase();
  return (
    categories.find(
      (c) => c.name.toLowerCase() === lower && c.type === preferredType
    ) ?? categories.find((c) => c.name.toLowerCase() === lower)
  );
}

export function autoCategorize(
  description: string,
  type: CategoryType,
  categories: Category[],
  userRules: CategoryRule[]
): string | null {
  const normalized = description.trim().toLowerCase();

  if (normalized) {
    // 1. User-defined rules take priority
    const sortedRules = [...userRules].sort(
      (a, b) => b.keyword.length - a.keyword.length
    );

    for (const rule of sortedRules) {
      const kw = rule.keyword.trim().toLowerCase();
      if (!kw) continue;
      if (normalized.includes(kw)) {
        const exists = categories.some((c) => c.id === rule.category_id);
        if (exists) {
          return rule.category_id;
        }
      }
    }

    // 2. Built-in default keyword rules
    for (const rule of DEFAULT_CATEGORY_RULES) {
      if (rule.keywords.some((kw) => normalized.includes(kw))) {
        const match = findCategoryByName(categories, rule.categoryName, type);
        if (match) {
          return match.id;
        }
      }
    }
  }

  // 3. Fallback to "Other"
  const otherCategory = findCategoryByName(categories, 'Other', type);
  return otherCategory?.id ?? null;
}

const NOISE_TOKENS = new Set([
  'upi',
  'imps',
  'neft',
  'rtgs',
  'pos',
  'atm',
  'ach',
  'nach',
  'ecs',
  'dr',
  'cr',
  'inb',
  'mb',
  'trf',
  'transfer',
  'payment',
  'paid',
  'to',
  'by',
  'from',
  'ref',
  'txn',
]);

export function extractKeywordSuggestion(description: string): string {
  const tokens = description
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => {
      if (token.length < 3) return false;
      if (/^\d+$/.test(token)) return false;
      if (NOISE_TOKENS.has(token)) return false;
      return true;
    });

  if (tokens.length > 0) {
    return tokens.slice(0, 2).join(' ').slice(0, 40);
  }

  return description.trim().toLowerCase().slice(0, 40);
}

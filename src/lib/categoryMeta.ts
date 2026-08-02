/**
 * Emoji badges for instant visual category scanning. Matched by name
 * first (specific), then falling back to the category group.
 */
import type { CategoryGroup } from '@/types/finance';

const BY_NAME: { pattern: RegExp; emoji: string }[] = [
  { pattern: /rent|mortgage|housing|home/i, emoji: '🏠' },
  { pattern: /grocer|food|supermarket/i, emoji: '🛒' },
  { pattern: /dining|restaurant|eat|coffee|cafe/i, emoji: '🍽️' },
  { pattern: /transport|fuel|gas|car|transit|rail|uber/i, emoji: '🚗' },
  { pattern: /util|electric|water|internet|phone/i, emoji: '💡' },
  { pattern: /subscrip|netflix|spotify|stream/i, emoji: '📺' },
  { pattern: /vacation|travel|holiday|trip/i, emoji: '✈️' },
  { pattern: /emergency/i, emoji: '🛟' },
  { pattern: /invest|brokerage|etf|stock/i, emoji: '📈' },
  { pattern: /health|medical|hsa|fsa|doctor/i, emoji: '🩺' },
  { pattern: /debt|loan|credit/i, emoji: '💳' },
  { pattern: /salary|income|pay|wage/i, emoji: '💰' },
  { pattern: /freelance|side|gig/i, emoji: '🧑‍💻' },
  { pattern: /gift|present/i, emoji: '🎁' },
  { pattern: /pet|dog|cat/i, emoji: '🐾' },
  { pattern: /kid|child|baby|school/i, emoji: '🎒' },
  { pattern: /fitness|gym|sport/i, emoji: '🏋️' },
  { pattern: /home ?down|downpayment|house fund/i, emoji: '🔑' },
];

const BY_GROUP: Record<CategoryGroup, string> = {
  income: '💰',
  fixed: '📌',
  variable: '🧾',
  sinking: '🎯',
  investment: '📈',
  debt: '💳',
};

export function categoryEmoji(name: string, group: CategoryGroup): string {
  for (const rule of BY_NAME) if (rule.pattern.test(name)) return rule.emoji;
  return BY_GROUP[group];
}

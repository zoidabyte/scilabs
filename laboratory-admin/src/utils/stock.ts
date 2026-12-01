import type { EquipmentItem } from '../types';

/**
 * One rule for "how is the stock?", used by the filter chip, its count and the badge on every row,
 * so they can never disagree.
 *
 *   out  - none left on the shelf
 *   low  - only 1 or 2 left AND that is half of the set or less (so 1 of 4 is low, but 1 of 1 or 9 of 9 is not)
 *   ok   - everything else
 */

/** At most this many left before an item can count as low. */
export const LOW_STOCK_LIMIT = 2;

/** ...and the shelf must be down to this share of the full set (or less). */
export const LOW_STOCK_SHARE = 0.5;

export type StockStatus = 'ok' | 'low' | 'out';

export function stockStatus(item: Pick<EquipmentItem, 'available' | 'total'>): StockStatus {
  if (item.total <= 0) return 'ok'; // nothing is tracked for this item (for example a service)
  if (item.available <= 0) return 'out';
  if (item.available <= LOW_STOCK_LIMIT && item.available / item.total <= LOW_STOCK_SHARE) return 'low';
  return 'ok';
}

/** True for items that are low or out of stock. */
export const needsAttention = (item: Pick<EquipmentItem, 'available' | 'total'>) => stockStatus(item) !== 'ok';
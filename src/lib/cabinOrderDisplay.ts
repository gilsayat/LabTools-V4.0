import { CabinOrderInfo } from '../types';

/**
 * Resolves the size label shown exclusively on the right-hand Cabin Orders tile.
 * ONLY when PrintName contains "Digital" (case-insensitive, e.g. "Digital File")
 * does it display "Digital" instead of PrintSize (such as "8x10").
 */
export function getCabinOrderTileSizeLabel(
  order: Pick<CabinOrderInfo, 'PrintSize' | 'PrintName'>
): string {
  if (order.PrintName && /digital/i.test(order.PrintName)) {
    return 'Digital';
  }
  return order.PrintSize ? order.PrintSize.trim() : '';
}

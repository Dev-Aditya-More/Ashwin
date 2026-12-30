/** A client payment that leaves less than this (in rupees) closes the account: the small rest is a discount. */
export const DISCOUNT_LIMIT = 1000;

/**
 * Discount saved with a client's payment. `due` is what the client owed before paying. A rest below
 * DISCOUNT_LIMIT is a discount; anything bigger is a part payment and stays on the client's balance.
 */
export function paymentDiscount(due: number, amount: number): number {
  const left = Math.round((due - amount) * 100) / 100;
  return left > 0 && left < DISCOUNT_LIMIT ? left : 0;
}

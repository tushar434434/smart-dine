import { describe, expect, it } from 'vitest';
import { calculateLineItem, canTransitionOrderStatus } from '../../modules/orders/order-state';

describe('Order State Machine', () => {
  it('allows valid happy-path transitions', () => {
    expect(canTransitionOrderStatus('PENDING_APPROVAL', 'ACCEPTED')).toBe(true);
    expect(canTransitionOrderStatus('ACCEPTED', 'PREPARING')).toBe(true);
    expect(canTransitionOrderStatus('PREPARING', 'READY')).toBe(true);
    expect(canTransitionOrderStatus('READY', 'SERVED')).toBe(true);
    expect(canTransitionOrderStatus('SERVED', 'COMPLETED')).toBe(true);
  });

  it('blocks illegal state jumps and terminal state mutations', () => {
    expect(canTransitionOrderStatus('PENDING_APPROVAL', 'COMPLETED')).toBe(false);
    expect(canTransitionOrderStatus('COMPLETED', 'REJECTED')).toBe(false);
    expect(canTransitionOrderStatus('REJECTED', 'ACCEPTED')).toBe(false);
  });
});

describe('Authoritative Line Item Pricing (Integer Cents)', () => {
  it('calculates subtotal, tax, and total accurately without float drift', () => {
    const result = calculateLineItem({
      unitPriceCents: 24950, // ₹249.50
      quantity: 2,
      taxRatePercent: 5,
    });
    expect(result.subtotalCents).toBe(49900);
    expect(result.taxCents).toBe(2495);
    expect(result.lineTotalCents).toBe(52395);
  });
});

import { OrderStatus } from '@prisma/client';

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  CREATED: ['PENDING_APPROVAL', 'CANCELLED'],
  PENDING_APPROVAL: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'REJECTED', 'CANCELLED'],
  PREPARING: ['READY', 'REJECTED'],
  READY: ['SERVED'],
  SERVED: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface LineItemPricingInput {
  unitPriceCents: number;
  quantity: number;
  taxRatePercent: number;
  discountCents?: number;
}

export interface CalculatedLineItem {
  subtotalCents: number;
  taxCents: number;
  discountCents: number;
  lineTotalCents: number;
}

/**
 * Pure integer-cent monetary calculation to avoid floating-point drift.
 */
export function calculateLineItem(input: LineItemPricingInput): CalculatedLineItem {
  const subtotalCents = input.unitPriceCents * input.quantity;
  const discountCents = Math.min(input.discountCents ?? 0, subtotalCents);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = Math.round((taxableCents * input.taxRatePercent) / 100);
  const lineTotalCents = taxableCents + taxCents;
  return { subtotalCents, taxCents, discountCents, lineTotalCents };
}

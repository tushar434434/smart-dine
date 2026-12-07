import { Router } from 'express';
import { OrderStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma, getTenantPrisma } from '../../infrastructure/database/prisma';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { resolveTenantContext } from '../../common/middleware/tenant.middleware';
import { validateBody } from '../../common/middleware/validate.middleware';
import { calculateLineItem, canTransitionOrderStatus } from './order-state';
import { generateSecureToken } from '../../common/utils/crypto';
import { Errors } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/response';
import { emitOrderEvent, emitRestaurantEvent } from '../../infrastructure/realtime/socket';

const router = Router();

const createOrderSchema = z.object({
  sessionToken: z.string().min(10),
  customerName: z.string().max(80).optional(),
  customerNotes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
        specialRequest: z.string().max(200).optional(),
      })
    )
    .min(1),
});

const statusUpdateSchema = z.object({
  status: z.enum(['PREPARING', 'READY', 'SERVED', 'COMPLETED']),
});

const rejectSchema = z.object({
  reason: z.string().min(3).max(300),
});

// Customer order creation (Authoritative DB pricing + immutable snapshots + Idempotency-Key)
router.post('/public/orders', validateBody(createOrderSchema), async (req, res, next) => {
  try {
    const idempotencyKey = req.header('idempotency-key');
    const session = await prisma.tableSession.findUnique({
      where: { sessionToken: req.body.sessionToken },
      include: { table: true, restaurant: true },
    });

    if (!session || session.status !== 'ACTIVE' || session.expiresAt < new Date()) {
      throw Errors.unauthorized('Table session is invalid or expired. Please rescan the QR code.');
    }

    if (idempotencyKey) {
      const existing = await prisma.idempotencyKey.findUnique({
        where: {
          restaurantId_key_endpoint: {
            restaurantId: session.restaurantId,
            key: idempotencyKey,
            endpoint: 'POST /public/orders',
          },
        },
      });
      if (existing) {
        return res.status(existing.responseCode).json(existing.responseBody);
      }
    }

    const requestedIds = req.body.items.map((i: { menuItemId: string }) => i.menuItemId);
    const dbItems = await prisma.menuItem.findMany({
      where: {
        id: { in: requestedIds },
        restaurantId: session.restaurantId,
        isArchived: false,
        deletedAt: null,
      },
      include: { availability: true },
    });

    const itemMap = new Map(dbItems.map((i) => [i.id, i]));
    let totalSubtotalCents = 0;
    let totalTaxCents = 0;
    let grandTotalCents = 0;

    const snapshotItems = req.body.items.map(
      (reqItem: { menuItemId: string; quantity: number; specialRequest?: string }) => {
        const menuItem = itemMap.get(reqItem.menuItemId);
        if (!menuItem) {
          throw Errors.badRequest('One or more menu items do not belong to this restaurant', 'INVALID_MENU_ITEM');
        }
        if (menuItem.availability && !menuItem.availability.isAvailable) {
          throw Errors.conflict(`Menu item "${menuItem.name}" is currently unavailable`, 'ITEM_UNAVAILABLE');
        }

        const unitPriceCents = Math.round(Number(menuItem.price) * 100);
        const calc = calculateLineItem({
          unitPriceCents,
          quantity: reqItem.quantity,
          taxRatePercent: Number(menuItem.taxRate),
        });

        totalSubtotalCents += calc.subtotalCents;
        totalTaxCents += calc.taxCents;
        grandTotalCents += calc.lineTotalCents;

        return {
          menuItemId: menuItem.id,
          dishNameSnapshot: menuItem.name,
          unitPrice: (unitPriceCents / 100).toFixed(2),
          quantity: reqItem.quantity,
          taxRate: menuItem.taxRate,
          taxAmount: (calc.taxCents / 100).toFixed(2),
          discountAmount: '0.00',
          lineTotal: (calc.lineTotalCents / 100).toFixed(2),
          specialRequest: reqItem.specialRequest,
        };
      }
    );

    const orderNumber = `SD-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const trackingToken = generateSecureToken(24);

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          restaurantId: session.restaurantId,
          tableSessionId: session.id,
          orderNumber,
          trackingToken,
          status: 'PENDING_APPROVAL',
          paymentStatus: 'UNPAID',
          customerName: req.body.customerName,
          customerNotes: req.body.customerNotes,
          subtotalAmount: (totalSubtotalCents / 100).toFixed(2),
          taxAmount: (totalTaxCents / 100).toFixed(2),
          totalAmount: (grandTotalCents / 100).toFixed(2),
          items: { create: snapshotItems },
          statusHistory: { create: { toStatus: 'PENDING_APPROVAL', reason: 'Order placed via table QR' } },
        },
        include: { items: true },
      });

      if (idempotencyKey) {
        await tx.idempotencyKey.create({
          data: {
            restaurantId: session.restaurantId,
            key: idempotencyKey,
            endpoint: 'POST /public/orders',
            responseCode: 201,
            responseBody: {
              success: true,
              message: 'Order created successfully',
              data: { orderId: created.id, orderNumber: created.orderNumber, trackingToken: created.trackingToken, status: created.status },
            },
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }

      return created;
    });

    emitRestaurantEvent(session.restaurantId, 'order:new', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      tableNumber: session.table.tableNumber,
      totalAmount: order.totalAmount,
      status: order.status,
    });

    return sendSuccess(
      res,
      { orderId: order.id, orderNumber: order.orderNumber, trackingToken: order.trackingToken, status: order.status, totalAmount: order.totalAmount },
      'Order created successfully',
      201
    );
  } catch (err) {
    return next(err);
  }
});

// Public live order tracking (REST source of truth)
router.get('/public/orders/:trackingToken', async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { trackingToken: req.params.trackingToken },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
        restaurant: { select: { name: true, slug: true, currency: true } },
        tableSession: { include: { table: { select: { tableNumber: true } } } },
      },
    });
    if (!order) throw Errors.notFound('Order not found');
    return sendSuccess(res, order, 'Order fetched');
  } catch (err) {
    return next(err);
  }
});

// Restaurant dashboard orders list
router.get('/orders', requireAuth, resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const statusFilter = req.query.status as OrderStatus | undefined;
    const orders = await db.order.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      include: { items: true, tableSession: { include: { table: { select: { tableNumber: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return sendSuccess(res, orders, 'Orders fetched');
  } catch (err) {
    return next(err);
  }
});

// Owner approves order
router.post('/orders/:id/approve', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const order = await db.order.findFirst({ where: { id: String(req.params.id) } });
    if (!order) throw Errors.notFound('Order not found');
    if (!canTransitionOrderStatus(order.status, 'ACCEPTED')) {
      throw Errors.conflict(`Cannot approve order in status ${order.status}`, 'INVALID_STATE_TRANSITION');
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'ACCEPTED',
        version: { increment: 1 },
        statusHistory: {
          create: { fromStatus: order.status, toStatus: 'ACCEPTED', changedById: req.user!.userId },
        },
      },
    });

    emitOrderEvent(updated.trackingToken, 'order:status', { status: updated.status, paymentStatus: updated.paymentStatus });
    return sendSuccess(res, updated, 'Order approved');
  } catch (err) {
    return next(err);
  }
});

// Owner rejects order
router.post('/orders/:id/reject', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), validateBody(rejectSchema), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const order = await db.order.findFirst({ where: { id: String(req.params.id) } });
    if (!order) throw Errors.notFound('Order not found');
    if (!canTransitionOrderStatus(order.status, 'REJECTED')) {
      throw Errors.conflict(`Cannot reject order in status ${order.status}`, 'INVALID_STATE_TRANSITION');
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: 'REJECTED',
        rejectionReason: req.body.reason,
        paymentStatus: order.paymentStatus === 'PAID' ? 'REFUND_PENDING' : order.paymentStatus,
        version: { increment: 1 },
        statusHistory: {
          create: { fromStatus: order.status, toStatus: 'REJECTED', changedById: req.user!.userId, reason: req.body.reason },
        },
      },
    });

    emitOrderEvent(updated.trackingToken, 'order:status', {
      status: updated.status,
      rejectionReason: updated.rejectionReason,
    });
    return sendSuccess(res, updated, 'Order rejected');
  } catch (err) {
    return next(err);
  }
});

// Kitchen/Staff updates operational status
router.patch(
  '/orders/:id/status',
  requireAuth,
  resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']),
  validateBody(statusUpdateSchema),
  async (req, res, next) => {
    try {
      const db = getTenantPrisma(req.tenant!.restaurantId);
      const order = await db.order.findFirst({ where: { id: String(req.params.id) } });
      if (!order) throw Errors.notFound('Order not found');

      const nextStatus = req.body.status as OrderStatus;
      if (!canTransitionOrderStatus(order.status, nextStatus)) {
        throw Errors.conflict(`Invalid transition from ${order.status} to ${nextStatus}`, 'INVALID_STATE_TRANSITION');
      }

      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          version: { increment: 1 },
          statusHistory: {
            create: { fromStatus: order.status, toStatus: nextStatus, changedById: req.user!.userId },
          },
        },
      });

      emitOrderEvent(updated.trackingToken, 'order:status', { status: updated.status });
      emitRestaurantEvent(req.tenant!.restaurantId, 'order:updated', { orderId: updated.id, status: updated.status });
      return sendSuccess(res, updated, 'Order status updated');
    } catch (err) {
      return next(err);
    }
  }
);

export default router;

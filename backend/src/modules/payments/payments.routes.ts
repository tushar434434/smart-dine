import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../infrastructure/database/prisma';
import {
  razorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../infrastructure/payments/razorpay';
import { validateBody } from '../../common/middleware/validate.middleware';
import { env } from '../../config/env';
import { Errors } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/response';
import { emitOrderEvent, emitRestaurantEvent } from '../../infrastructure/realtime/socket';

const router = Router();

const verifyPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

router.post('/orders/:id/payment', async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) throw Errors.notFound('Order not found');
    if (order.status !== 'ACCEPTED') {
      throw Errors.conflict('Order must be accepted by the restaurant before payment', 'ORDER_NOT_ACCEPTED');
    }
    if (order.paymentStatus === 'PAID') {
      throw Errors.conflict('Order is already paid', 'ALREADY_PAID');
    }

    const amountPaise = Math.round(Number(order.totalAmount) * 100);
    const gatewayOrder = await razorpayClient.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: { orderId: order.id, restaurantId: order.restaurantId },
    });

    const payment = await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: 'PAYMENT_PENDING' },
      });

      return tx.payment.create({
        data: {
          restaurantId: order.restaurantId,
          orderId: order.id,
          gatewayOrderId: gatewayOrder.id,
          amount: order.totalAmount,
          currency: 'INR',
          status: 'PAYMENT_PENDING',
        },
      });
    });

    return sendSuccess(
      res,
      {
        paymentId: payment.id,
        razorpayOrderId: gatewayOrder.id,
        keyId: env.RAZORPAY_KEY_ID,
        amountPaise,
        currency: 'INR',
      },
      'Payment initiated'
    );
  } catch (err) {
    return next(err);
  }
});

router.post('/payments/verify', validateBody(verifyPaymentSchema), async (req, res, next) => {
  try {
    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
    const isValid = verifyRazorpayPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    if (!isValid) {
      throw Errors.badRequest('Invalid payment signature', 'INVALID_PAYMENT_SIGNATURE');
    }

    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: razorpayOrderId },
      include: { order: true },
    });
    if (!payment) throw Errors.notFound('Payment record not found');

    if (payment.status !== 'PAID') {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'PAID', gatewayPaymentId: razorpayPaymentId },
        });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: 'PAID' },
        });
      });

      emitOrderEvent(payment.order.trackingToken, 'payment:confirmed', { paymentStatus: 'PAID' });
      emitRestaurantEvent(payment.restaurantId, 'payment:confirmed', { orderId: payment.orderId });
    }

    return sendSuccess(res, { paymentStatus: 'PAID', orderId: payment.orderId }, 'Payment verified');
  } catch (err) {
    return next(err);
  }
});

// Idempotent Razorpay Webhook Receiver (verifies raw body HMAC)
router.post('/webhooks/razorpay', async (req, res, next) => {
  try {
    const signature = req.header('x-razorpay-signature') ?? '';
    const rawBody = req.rawBody;
    if (!rawBody || !verifyRazorpayWebhookSignature(rawBody, signature)) {
      throw Errors.unauthorized('Invalid Razorpay webhook signature');
    }

    const eventId = req.header('x-razorpay-event-id') ?? `evt_${Date.now()}`;
    const eventType = req.body.event as string;
    const entity = req.body.payload?.payment?.entity;

    if (eventType === 'payment.captured' && entity?.order_id) {
      const payment = await prisma.payment.findUnique({
        where: { gatewayOrderId: entity.order_id },
        include: { order: true },
      });

      if (payment) {
        const alreadyProcessed = await prisma.paymentEvent.findUnique({ where: { gatewayEventId: eventId } });
        if (!alreadyProcessed) {
          await prisma.$transaction(async (tx) => {
            await tx.paymentEvent.create({
              data: { paymentId: payment.id, gatewayEventId: eventId, eventType, payload: req.body },
            });
            await tx.payment.update({
              where: { id: payment.id },
              data: { status: 'PAID', gatewayPaymentId: entity.id },
            });
            await tx.order.update({
              where: { id: payment.orderId },
              data: { paymentStatus: 'PAID' },
            });
          });
          emitOrderEvent(payment.order.trackingToken, 'payment:confirmed', { paymentStatus: 'PAID' });
        }
      }
    }

    return sendSuccess(res, { received: true }, 'Webhook processed');
  } catch (err) {
    return next(err);
  }
});

export default router;

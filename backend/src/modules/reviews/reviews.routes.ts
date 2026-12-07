import { Router } from 'express';
import { z } from 'zod';
import { prisma, getTenantPrisma } from '../../infrastructure/database/prisma';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { resolveTenantContext } from '../../common/middleware/tenant.middleware';
import { validateBody } from '../../common/middleware/validate.middleware';
import { Errors } from '../../common/errors/AppError';
import { sendSuccess } from '../../common/utils/response';

const router = Router();

const reviewSchema = z.object({
  trackingToken: z.string().min(10),
  rating: z.number().int().min(1).max(5),
  foodRating: z.number().int().min(1).max(5).optional(),
  serviceRating: z.number().int().min(1).max(5).optional(),
  comment: z.string().max(1000).optional(),
});

const replySchema = z.object({
  message: z.string().min(2).max(600),
});

router.post('/public/reviews', validateBody(reviewSchema), async (req, res, next) => {
  try {
    const order = await prisma.order.findUnique({
      where: { trackingToken: req.body.trackingToken },
      include: { review: true },
    });
    if (!order) throw Errors.notFound('Order not found');
    if (order.status !== 'COMPLETED') {
      throw Errors.conflict('Reviews can only be submitted for completed orders', 'ORDER_NOT_COMPLETED');
    }
    if (order.review) {
      throw Errors.conflict('A review has already been submitted for this order', 'REVIEW_ALREADY_EXISTS');
    }

    const review = await prisma.review.create({
      data: {
        restaurantId: order.restaurantId,
        orderId: order.id,
        rating: req.body.rating,
        foodRating: req.body.foodRating,
        serviceRating: req.body.serviceRating,
        comment: req.body.comment,
      },
    });
    return sendSuccess(res, review, 'Thank you for your feedback', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/reviews', requireAuth, resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const reviews = await db.review.findMany({
      include: { replies: true, order: { select: { orderNumber: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, reviews, 'Reviews fetched');
  } catch (err) {
    return next(err);
  }
});

router.post('/reviews/:id/reply', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), validateBody(replySchema), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const review = await db.review.findFirst({ where: { id: String(req.params.id) } });
    if (!review) throw Errors.notFound('Review not found');

    const reply = await prisma.reviewReply.create({
      data: { reviewId: review.id, authorId: req.user!.userId, message: req.body.message },
    });
    return sendSuccess(res, reply, 'Reply posted', 201);
  } catch (err) {
    return next(err);
  }
});

export default router;

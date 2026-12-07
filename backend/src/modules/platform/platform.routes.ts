import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../infrastructure/database/prisma';
import { requireAuth, requirePlatformAdmin } from '../../common/middleware/auth.middleware';
import { validateBody } from '../../common/middleware/validate.middleware';
import { sendSuccess } from '../../common/utils/response';

const router = Router();
router.use(requireAuth, requirePlatformAdmin);

const statusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION']),
});

router.get('/platform/restaurants', async (_req, res, next) => {
  try {
    const restaurants = await prisma.restaurant.findMany({
      where: { deletedAt: null },
      include: { _count: { select: { tables: true, orders: true, menuItems: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, restaurants, 'Platform restaurants fetched');
  } catch (err) {
    return next(err);
  }
});

router.patch('/platform/restaurants/:id/status', validateBody(statusSchema), async (req, res, next) => {
  try {
    const updated = await prisma.restaurant.update({
      where: { id: String(req.params.id) },
      data: { status: req.body.status },
    });
    return sendSuccess(res, updated, 'Restaurant status updated');
  } catch (err) {
    return next(err);
  }
});

router.get('/platform/analytics', async (_req, res, next) => {
  try {
    const [totalRestaurants, activeRestaurants, totalOrders] = await Promise.all([
      prisma.restaurant.count({ where: { deletedAt: null } }),
      prisma.restaurant.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.order.count(),
    ]);
    return sendSuccess(res, { totalRestaurants, activeRestaurants, totalOrders }, 'Platform analytics fetched');
  } catch (err) {
    return next(err);
  }
});

export default router;

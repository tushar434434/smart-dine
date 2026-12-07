import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { resolveTenantContext } from '../../common/middleware/tenant.middleware';
import { validateBody } from '../../common/middleware/validate.middleware';
import { getTenantPrisma, prisma } from '../../infrastructure/database/prisma';
import { sendSuccess } from '../../common/utils/response';
import { Errors } from '../../common/errors/AppError';

const router = Router();

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  sortOrder: z.number().int().min(0).default(0),
});

const menuItemSchema = z.object({
  categoryId: z.string().uuid(),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  price: z.number().positive(),
  taxRate: z.number().min(0).max(50).default(5),
  prepTimeMinutes: z.number().int().min(1).max(180).default(15),
  isVegetarian: z.boolean().default(false),
  imageUrl: z.string().url().optional(),
});

const availabilitySchema = z.object({
  isAvailable: z.boolean(),
  unavailableReason: z.string().max(200).optional(),
});

router.post('/categories', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), validateBody(categorySchema), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const category = await db.category.create({
      data: {
        restaurantId: req.tenant!.restaurantId,
        name: req.body.name,
        sortOrder: req.body.sortOrder,
      },
    });
    return sendSuccess(res, category, 'Category created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/categories', requireAuth, resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const categories = await db.category.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });
    return sendSuccess(res, categories, 'Categories fetched');
  } catch (err) {
    return next(err);
  }
});

router.post('/menu-items', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), validateBody(menuItemSchema), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const category = await db.category.findFirst({ where: { id: req.body.categoryId, deletedAt: null } });
    if (!category) throw Errors.notFound('Category not found in this restaurant');

    const item = await prisma.menuItem.create({
      data: {
        restaurantId: req.tenant!.restaurantId,
        categoryId: req.body.categoryId,
        name: req.body.name,
        description: req.body.description,
        price: req.body.price,
        taxRate: req.body.taxRate,
        prepTimeMinutes: req.body.prepTimeMinutes,
        isVegetarian: req.body.isVegetarian,
        availability: { create: { isAvailable: true } },
        ...(req.body.imageUrl ? { images: { create: { url: req.body.imageUrl, isPrimary: true } } } : {}),
      },
      include: { availability: true, images: true },
    });
    return sendSuccess(res, item, 'Menu item created', 201);
  } catch (err) {
    return next(err);
  }
});

router.get('/menu-items', requireAuth, resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const items = await db.menuItem.findMany({
      where: { deletedAt: null },
      include: { category: true, availability: true, images: true },
      orderBy: { createdAt: 'desc' },
    });
    return sendSuccess(res, items, 'Menu items fetched');
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/menu-items/:id/availability',
  requireAuth,
  resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']),
  validateBody(availabilitySchema),
  async (req, res, next) => {
    try {
      const db = getTenantPrisma(req.tenant!.restaurantId);
      const item = await db.menuItem.findFirst({ where: { id: String(req.params.id), deletedAt: null } });
      if (!item) throw Errors.notFound('Menu item not found');

      const availability = await prisma.menuItemAvailability.upsert({
        where: { menuItemId: item.id },
        update: { isAvailable: req.body.isAvailable, unavailableReason: req.body.unavailableReason ?? null },
        create: { menuItemId: item.id, isAvailable: req.body.isAvailable, unavailableReason: req.body.unavailableReason ?? null },
      });
      return sendSuccess(res, availability, 'Availability updated');
    } catch (err) {
      return next(err);
    }
  }
);

export default router;

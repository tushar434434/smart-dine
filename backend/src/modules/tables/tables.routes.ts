import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { resolveTenantContext } from '../../common/middleware/tenant.middleware';
import { validateBody } from '../../common/middleware/validate.middleware';
import { getTenantPrisma, prisma } from '../../infrastructure/database/prisma';
import { generateSecureToken } from '../../common/utils/crypto';
import { sendSuccess } from '../../common/utils/response';
import { Errors } from '../../common/errors/AppError';
import { env } from '../../config/env';

const router = Router();

const createTableSchema = z.object({
  tableNumber: z.string().min(1).max(20),
  capacity: z.number().int().min(1).max(30).default(4),
});

router.post(
  '/tables',
  requireAuth,
  resolveTenantContext(['RESTAURANT_OWNER']),
  validateBody(createTableSchema),
  async (req, res, next) => {
    try {
      const db = getTenantPrisma(req.tenant!.restaurantId);
      const table = await db.restaurantTable.create({
        data: {
          restaurantId: req.tenant!.restaurantId,
          tableNumber: req.body.tableNumber,
          capacity: req.body.capacity,
          qrToken: generateSecureToken(32),
        },
      });
      return sendSuccess(res, table, 'Table created successfully', 201);
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/tables', requireAuth, resolveTenantContext(['RESTAURANT_OWNER', 'RESTAURANT_STAFF']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const tables = await db.restaurantTable.findMany({
      where: { deletedAt: null },
      orderBy: { tableNumber: 'asc' },
    });
    return sendSuccess(res, tables, 'Tables fetched');
  } catch (err) {
    return next(err);
  }
});

router.post('/tables/:id/qr', requireAuth, resolveTenantContext(['RESTAURANT_OWNER']), async (req, res, next) => {
  try {
    const db = getTenantPrisma(req.tenant!.restaurantId);
    const table = await db.restaurantTable.findFirst({ where: { id: String(req.params.id), deletedAt: null } });
    if (!table) throw Errors.notFound('Table not found');

    const newQrToken = generateSecureToken(32);
    const updated = await prisma.restaurantTable.update({
      where: { id: table.id },
      data: { qrToken: newQrToken, qrRotatedAt: new Date() },
      include: { restaurant: { select: { slug: true } } },
    });

    const publicUrl = `${env.APP_URL}/r/${updated.restaurant.slug}/t/${updated.qrToken}`;
    const qrDataUrl = await QRCode.toDataURL(publicUrl, { width: 400, margin: 2 });

    return sendSuccess(res, { tableId: updated.id, qrToken: updated.qrToken, publicUrl, qrDataUrl }, 'QR rotated successfully');
  } catch (err) {
    return next(err);
  }
});

// Public QR resolution -> creates or resumes an active TableSession + returns public menu
router.get('/public/qr/:token', async (req, res, next) => {
  try {
    const table = await prisma.restaurantTable.findUnique({
      where: { qrToken: req.params.token },
      include: { restaurant: true },
    });

    if (!table || table.deletedAt || table.status !== 'ACTIVE' || table.restaurant.status !== 'ACTIVE') {
      throw Errors.notFound('Invalid or inactive table QR code');
    }

    let session = await prisma.tableSession.findFirst({
      where: { tableId: table.id, status: 'ACTIVE', expiresAt: { gt: new Date() } },
    });

    if (!session) {
      session = await prisma.tableSession.create({
        data: {
          restaurantId: table.restaurantId,
          tableId: table.id,
          sessionToken: generateSecureToken(32),
          expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
        },
      });
    }

    const categories = await prisma.category.findMany({
      where: { restaurantId: table.restaurantId, isArchived: false, deletedAt: null },
      orderBy: { sortOrder: 'asc' },
      include: {
        menuItems: {
          where: { isArchived: false, deletedAt: null },
          include: { images: true, availability: true },
        },
      },
    });

    return sendSuccess(
      res,
      {
        sessionToken: session.sessionToken,
        table: { tableNumber: table.tableNumber, capacity: table.capacity },
        restaurant: {
          name: table.restaurant.name,
          slug: table.restaurant.slug,
          description: table.restaurant.description,
          currency: table.restaurant.currency,
        },
        categories,
      },
      'Table session initialized'
    );
  } catch (err) {
    return next(err);
  }
});

export default router;

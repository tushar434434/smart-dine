import { MembershipRole } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { prisma } from '../../infrastructure/database/prisma';
import { Errors } from '../errors/AppError';

/**
 * Resolves tenant context strictly from authenticated Membership records.
 * Optional X-Restaurant-Id header is only used as a selector if the user belongs to multiple restaurants
 * and MUST match an active membership owned by req.user.userId.
 */
export function resolveTenantContext(allowedRoles?: MembershipRole[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        return next(Errors.unauthorized());
      }

      const requestedRestaurantId = req.header('x-restaurant-id');
      const membership = await prisma.membership.findFirst({
        where: {
          userId: req.user.userId,
          isActive: true,
          ...(requestedRestaurantId ? { restaurantId: requestedRestaurantId } : {}),
          restaurant: { status: 'ACTIVE', deletedAt: null },
        },
        select: { restaurantId: true, role: true },
      });

      if (!membership) {
        return next(Errors.forbidden('No active restaurant membership found'));
      }

      if (allowedRoles && !allowedRoles.includes(membership.role)) {
        return next(Errors.forbidden('Role is not authorized for this operation'));
      }

      req.tenant = {
        restaurantId: membership.restaurantId,
        role: membership.role,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const TENANT_SCOPED_MODELS = new Set([
  'RestaurantTable',
  'TableSession',
  'Category',
  'MenuItem',
  'Order',
  'Payment',
  'Review',
  'Notification',
]);

/**
 * Creates a tenant-scoped Prisma client that automatically injects
 * restaurantId into read, update, and delete filters, enforcing tenant isolation by default.
 */
export function getTenantPrisma(restaurantId: string) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (model && TENANT_SCOPED_MODELS.has(model)) {
            const mutableArgs = (args ?? {}) as Record<string, unknown>;
            if (
              operation === 'findMany' ||
              operation === 'findFirst' ||
              operation === 'count' ||
              operation === 'updateMany' ||
              operation === 'deleteMany'
            ) {
              mutableArgs.where = {
                ...(mutableArgs.where as Record<string, unknown> | undefined),
                restaurantId,
              };
            }
            if (operation === 'create') {
              mutableArgs.data = {
                ...(mutableArgs.data as Record<string, unknown> | undefined),
                restaurantId,
              };
            }
          }
          return query(args);
        },
      },
    },
  });
}

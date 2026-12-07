import { GlobalRole, MembershipRole } from '@prisma/client';

export interface AuthUserContext {
  userId: string;
  email: string;
  globalRole: GlobalRole;
}

export interface TenantContext {
  restaurantId: string;
  role: MembershipRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
      tenant?: TenantContext;
      rawBody?: Buffer;
    }
  }
}

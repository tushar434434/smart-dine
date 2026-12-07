import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../../infrastructure/database/prisma';
import { Errors } from '../../common/errors/AppError';
import { signAccessToken } from '../../common/utils/jwt';
import { generateSecureToken, sha256 } from '../../common/utils/crypto';
import { env } from '../../config/env';

export class AuthService {
  async registerOwner(input: {
    fullName: string;
    email: string;
    password: string;
    restaurantName: string;
    restaurantSlug: string;
  }) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw Errors.conflict('Email is already registered', 'EMAIL_EXISTS');
    }

    const slugExists = await prisma.restaurant.findUnique({ where: { slug: input.restaurantSlug } });
    if (slugExists) {
      throw Errors.conflict('Restaurant slug is already taken', 'SLUG_EXISTS');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          fullName: input.fullName,
          passwordHash,
          globalRole: 'USER',
        },
      });

      const restaurant = await tx.restaurant.create({
        data: {
          name: input.restaurantName,
          slug: input.restaurantSlug,
          status: 'ACTIVE',
        },
      });

      await tx.membership.create({
        data: {
          userId: user.id,
          restaurantId: restaurant.id,
          role: 'RESTAURANT_OWNER',
        },
      });

      return { user, restaurant };
    });

    const tokens = await this.issueTokenPair(result.user.id, result.user.email, result.user.globalRole);
    return {
      user: { id: result.user.id, email: result.user.email, fullName: result.user.fullName },
      restaurant: { id: result.restaurant.id, name: result.restaurant.name, slug: result.restaurant.slug },
      ...tokens,
    };
  }

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { memberships: { where: { isActive: true }, include: { restaurant: true } } },
    });

    if (!user || !user.isActive || user.deletedAt) {
      throw Errors.unauthorized('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw Errors.unauthorized('Invalid email or password');
    }

    const tokens = await this.issueTokenPair(user.id, user.email, user.globalRole);
    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        globalRole: user.globalRole,
        memberships: user.memberships.map((m) => ({
          restaurantId: m.restaurantId,
          restaurantName: m.restaurant.name,
          restaurantSlug: m.restaurant.slug,
          role: m.role,
        })),
      },
      ...tokens,
    };
  }

  async rotateRefreshToken(rawToken: string) {
    const tokenHash = sha256(rawToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.expiresAt < new Date()) {
      throw Errors.unauthorized('Invalid or expired refresh token');
    }

    // Reuse detection: revoke entire token family if a revoked token is replayed
    if (stored.revokedAt) {
      await prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId },
        data: { revokedAt: new Date() },
      });
      throw Errors.unauthorized('Refresh token reuse detected. Session revoked.');
    }

    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokenPair(stored.user.id, stored.user.email, stored.user.globalRole, stored.familyId);
  }

  async logout(rawToken?: string) {
    if (!rawToken) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(rawToken) },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    globalRole: 'PLATFORM_SUPER_ADMIN' | 'USER',
    existingFamilyId?: string
  ) {
    const accessToken = signAccessToken({ sub: userId, email, globalRole });
    const rawRefreshToken = generateSecureToken(48);
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: sha256(rawRefreshToken),
        familyId: existingFamilyId ?? crypto.randomUUID(),
        expiresAt,
      },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }
}

import { Router } from 'express';
import { AuthService } from './auth.service';
import { loginSchema, registerSchema } from './auth.schema';
import { validateBody } from '../../common/middleware/validate.middleware';
import { requireAuth } from '../../common/middleware/auth.middleware';
import { sendSuccess } from '../../common/utils/response';
import { prisma } from '../../infrastructure/database/prisma';

const router = Router();
const authService = new AuthService();

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const data = await authService.registerOwner(req.body);
    res.cookie('refreshToken', data.refreshToken, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/v1/auth',
    });
    return sendSuccess(res, { user: data.user, restaurant: data.restaurant, accessToken: data.accessToken }, 'Registration successful', 201);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const data = await authService.login(req.body.email, req.body.password);
    res.cookie('refreshToken', data.refreshToken, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/v1/auth',
    });
    return sendSuccess(res, { user: data.user, accessToken: data.accessToken }, 'Login successful');
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.refreshToken as string | undefined;
    if (!rawToken) {
      return res.status(401).json({ success: false, message: 'Missing refresh token', code: 'UNAUTHORIZED' });
    }
    const tokens = await authService.rotateRefreshToken(rawToken);
    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/v1/auth',
    });
    return sendSuccess(res, { accessToken: tokens.accessToken }, 'Token refreshed');
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(req.cookies?.refreshToken as string | undefined);
    res.clearCookie('refreshToken', { path: '/api/v1/auth' });
    return sendSuccess(res, null, 'Logged out successfully');
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        globalRole: true,
        memberships: {
          where: { isActive: true },
          select: {
            restaurantId: true,
            role: true,
            restaurant: { select: { name: true, slug: true, status: true } },
          },
        },
      },
    });
    return sendSuccess(res, user, 'Current user fetched');
  } catch (err) {
    return next(err);
  }
});

export default router;

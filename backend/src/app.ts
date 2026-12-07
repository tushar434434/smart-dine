import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';

import { env } from './config/env';
import { logger } from './common/utils/logger';
import { errorHandler } from './common/middleware/error.middleware';

import authRoutes from './modules/auth/auth.routes';
import tablesRoutes from './modules/tables/tables.routes';
import menuRoutes from './modules/menu/menu.routes';
import ordersRoutes from './modules/orders/orders.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import reviewsRoutes from './modules/reviews/reviews.routes';
import platformRoutes from './modules/platform/platform.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.APP_URL, credentials: true }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));

  // Capture raw body for Razorpay webhook HMAC verification
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
      },
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // OpenAPI Docs
  try {
    const swaggerDoc = YAML.load(path.resolve(__dirname, '../../docs/API_SPEC.yaml'));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc));
  } catch {
    // Optional in isolated test environments
  }

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'smartdine-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', tablesRoutes);
  app.use('/api/v1', menuRoutes);
  app.use('/api/v1', ordersRoutes);
  app.use('/api/v1', paymentsRoutes);
  app.use('/api/v1', reviewsRoutes);
  app.use('/api/v1', platformRoutes);

  app.use(errorHandler);
  return app;
}

import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { initSocketServer } from './infrastructure/realtime/socket';
import { logger } from './common/utils/logger';

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'SmartDine API server listening');
});

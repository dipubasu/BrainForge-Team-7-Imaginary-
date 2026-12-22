import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'node:fs';
import { config } from './config/env.js';
import { getDbStatus, countPendingOutbox } from './config/db.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import usersRoutes from './routes/users.routes.js';
import metaRoutes from './routes/meta.routes.js';
import issuesRoutes from './routes/issues.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import { adminRouter, statsRouter } from './routes/admin.routes.js';

const openApiSpec = JSON.parse(fs.readFileSync(new URL('./docs/openapi.json', import.meta.url), 'utf8'));
const swaggerHtml = `<!doctype html>
<html><head>
  <meta charset="utf-8"/>
  <title>NagarSetu API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head><body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>window.onload=()=>SwaggerUIBundle({url:'/api-docs/openapi.json',dom_id:'#swagger-ui',presets:[SwaggerUIBundle.presets.apis,SwaggerUIBundle.SwaggerUIStandalonePreset],layout:'BaseLayout'});</script>
</body></html>`;

export function createApp() {
  const app = express();
  // Docs before helmet: Swagger UI needs its inline scripts/assets unblocked by CSP.
  app.get('/api-docs/openapi.json', (_req, res) => res.json(openApiSpec));
  app.get(['/api-docs', '/api-docs/'], (_req, res) => res.type('html').send(swaggerHtml));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => res.json({ name: 'NagarSetu API', version: '1.0.0', docs: '/api-docs', openapi: '/api-docs/openapi.json', health: '/api/health' }));
  app.get('/api/health', async (_req, res) => {
    res.json({ status: 'ok', db: getDbStatus(), pendingOutbox: await countPendingOutbox().catch(() => -1) });
  });

  app.use('/uploads', express.static(config.uploadDir));
  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/issues', issuesRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/admin', adminRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api', metaRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

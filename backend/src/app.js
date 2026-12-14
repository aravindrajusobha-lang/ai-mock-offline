import express from 'express';
import helmet from 'helmet';
import { json } from 'express';
import path from 'path';
import { createHealthRouter } from './routes/health.js';
import { createAuthRouter } from './routes/auth.js';
import { createNotesRouter } from './routes/notes.js';
import { createInterviewsRouter } from './routes/interviews.js';
import { createLiveInterviewRouter } from './routes/liveInterview.js';
import { createCareerLibraryRouter } from './routes/careerLibrary.js';
import { createCareerInterviewsRouter } from './routes/careerInterviews.js';
import { createReportsRouter } from './routes/reports.js';
import { createPortalCatalogRouter } from './routes/portalCatalog.js';
import { createPortalLearningRouter } from './routes/portalLearning.js';
import { createAiRouter } from '../../aiservice/src/router.js';
import { createHistoryRouter, createProgressRouter } from './routes/history.js';
import { createDataRouter } from './routes/data.js';
import { createAdminRouter } from './routes/admin.js';
import { requireAuth } from './middleware/requireAuth.js';
import { hostGuard } from './middleware/hostGuard.js';
import { originGuard } from './middleware/originGuard.js';
import { errorHandler } from './middleware/errors.js';
import { rateLimit } from './middleware/rateLimit.js';

export function createApp({ db, config }) {
  const app = express();
  // expose config for middleware that may need it
  app.set('config', config);
  app.set('db', db);

  // Security headers
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:"],
        "font-src": ["'self'"],
        "connect-src": ["'self'"],
        "media-src": ["'self'", "blob:"],
        "object-src": ["'none'"],
        "base-uri": ["'self'"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"]
      }
    }
  }));

  // JSON body parser
  app.use(json({ limit: '1mb' }));

  // Host & Origin guards
  app.use(hostGuard);
  app.use(originGuard);

  // Rate limiting (simple placeholder)
  app.use(rateLimit);

  // API router base path
  const apiRouter = express.Router();
  apiRouter.use('/health', createHealthRouter());
  apiRouter.use('/auth', createAuthRouter());
  apiRouter.use('/', createPortalCatalogRouter());
  apiRouter.use('/', createPortalLearningRouter());
  apiRouter.use('/notes', createNotesRouter());
  apiRouter.use('/interviews', createCareerInterviewsRouter());
  apiRouter.use('/interviews', createInterviewsRouter());
  apiRouter.use('/interview', createLiveInterviewRouter());
  apiRouter.use('/reports', createReportsRouter());
  apiRouter.use('/history', createHistoryRouter());
  apiRouter.use('/progress', createProgressRouter());
  apiRouter.use('/data', createDataRouter());
  apiRouter.use('/admin', createAdminRouter());
  apiRouter.use('/ai', requireAuth, createAiRouter(express));
  // unknown API routes -> 404 JSON
  apiRouter.use((req, res, next) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'API route not found' } });
  });

  app.use('/api', apiRouter);

  // Static folder (if provided)
  if (config.staticDir) {
    app.use(express.static(config.staticDir));
    // fallback to index.html for non‑API GETs
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.startsWith('/api/')) return next();
      const indexPath = path.join(config.staticDir, 'index.html');
      res.sendFile(indexPath, err => {
        if (err) next();
      });
    });
  }

  // Final error handler
  app.use(errorHandler);

  return app;
}

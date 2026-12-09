import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { corsOrigin } from './config';
import { errorHandler } from './lib/http';
import { authRouter } from './routes/auth';
import { catalogRouter } from './routes/catalog';
import { customerRouter } from './routes/customer';
import { providerRouter } from './routes/provider';
import { adminRouter } from './routes/admin';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/auth', authRouter);
  app.use('/catalog', catalogRouter);
  app.use('/jobs', customerRouter);
  app.use('/provider', providerRouter);
  app.use('/admin', adminRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });
  app.use(errorHandler);
  return app;
}

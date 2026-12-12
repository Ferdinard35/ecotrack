import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProduction } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error';
import { health } from './controllers/meta.controller';
import { apiLimiter } from './middleware/rateLimit';
import routes from './routes';

export function createApp() {
  const app = express();

  // behind Render's proxy
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // curl/Postman send no Origin
        if (!origin || env.CLIENT_URLS.includes(origin)) return cb(null, true);
        cb(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '100kb' }));
  // health pings every few minutes would bury the real requests in the log
  const skip = (req: express.Request) => req.path === '/api/health';
  if (env.NODE_ENV !== 'test') app.use(morgan(isProduction ? 'combined' : 'dev', { skip }));

  app.get('/', (_req, res) => {
    res.json({ name: 'EcoTrack API', docs: '/api/health' });
  });

  // outside the rate limit, so a pinger every few minutes never eats into anyone's quota
  app.get('/api/health', health);
  app.use('/api', apiLimiter, routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

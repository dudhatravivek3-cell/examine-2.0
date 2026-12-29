import cors, { CorsOptions } from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { envConfig } from './config/env.config.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRouter } from './routes/index.js';

function buildCorsOptions(): CorsOptions {
  const allowedOrigins = envConfig.corsOrigins;
  const allowAll = allowedOrigins.includes('*');

  return {
    origin(origin, callback) {
      if (!origin || allowAll || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: !allowAll,
  };
}

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use('/api/products', cors({ origin: '*', methods: ['GET', 'OPTIONS'], credentials: false }));
  app.use('/api/content', cors({ origin: '*', methods: ['GET', 'OPTIONS'], credentials: false }));
  app.use('/api/sitemap.xml', cors({ origin: '*', methods: ['GET', 'OPTIONS'], credentials: false }));
  app.use(cors(buildCorsOptions()));
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

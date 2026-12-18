import express from 'express';
import cors from 'cors';
import { createAuthRouter } from './routes/auth.js';
import { createStoriesRouter } from './routes/stories.js';
import { createChaptersRouter } from './routes/chapters.js';
import { createLibraryRouter } from './routes/library.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp(db) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/stories', createStoriesRouter(db));
  app.use('/api/chapters', createChaptersRouter(db));
  app.use('/api', createLibraryRouter(db));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

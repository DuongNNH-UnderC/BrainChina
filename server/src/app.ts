import express from 'express';
import { createRequireAuthentication } from './auth/session.ts';
import { authRouter } from './auth/router.ts';
import type { AuthRepository } from './auth/types.ts';
import { wordRouter } from './words/router.ts';
import type { WordRepository } from './words/types.ts';
import { practiceRouter } from './practice/router.ts';
import type { PracticeRepository } from './practice/types.ts';
import { dashboardRouter } from './dashboard/router.ts';
import type { DashboardRepository } from './dashboard/types.ts';

export function createApp(
  repository: AuthRepository,
  sessionSecret: string,
  wordRepository: WordRepository,
  practiceRepository: PracticeRepository,
  dashboardRepository: DashboardRepository,
  clientOrigin = 'http://localhost:5173',
) {
  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 characters.');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use((request, response, next) => {
    const origin = request.get('origin');

    if (origin === clientOrigin) {
      response.setHeader('Access-Control-Allow-Origin', clientOrigin);
      response.setHeader('Access-Control-Allow-Credentials', 'true');
      response.setHeader('Vary', 'Origin');
    }

    if (request.method === 'OPTIONS' && origin === clientOrigin) {
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      response.sendStatus(204);
      return;
    }

    if (origin && origin !== clientOrigin && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      response.status(403).json({ message: 'Yêu cầu không được phép.' });
      return;
    }

    next();
  });
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter(repository, sessionSecret));

  app.use('/api', createRequireAuthentication(repository, sessionSecret));
  app.use('/api/words', wordRouter(wordRepository));
  app.use('/api/practice', practiceRouter(practiceRepository));
  app.use('/api/dashboard', dashboardRouter(dashboardRepository));

  app.use('/api', (_request, response) => {
    response.status(404).json({ message: 'Không tìm thấy tài nguyên.' });
  });

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error('API request failed:', error instanceof Error ? error.name : 'Unknown error');
      response.status(500).json({ message: 'Đã xảy ra lỗi máy chủ. Vui lòng thử lại sau.' });
    },
  );

  return app;
}

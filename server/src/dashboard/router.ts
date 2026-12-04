import { Router } from 'express';
import type { DashboardRepository } from './types.ts';

export function dashboardRouter(repository: DashboardRepository): Router {
  const router = Router();

  router.get('/', async (request, response, next) => {
    try {
      const metrics = await repository.getMetrics(request.authUser!.id);
      response.status(200).json(metrics);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

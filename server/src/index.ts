import { createApp } from './app.ts';
import { prismaAuthRepository } from './auth/prismaRepository.ts';
import { prismaWordRepository } from './words/prismaRepository.ts';
import { prismaPracticeRepository } from './practice/prismaRepository.ts';
import { prismaDashboardRepository } from './dashboard/prismaRepository.ts';
import { prisma } from './lib/prisma.ts';

const port = Number(process.env.PORT ?? 3000);
const sessionSecret = process.env.SESSION_SECRET;

async function startServer(): Promise<void> {
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 characters.');
  }

  await prisma.$connect();

  const app = createApp(
    prismaAuthRepository,
    sessionSecret,
    prismaWordRepository,
    prismaPracticeRepository,
    prismaDashboardRepository,
    process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  );

  app.listen(port, () => {
    console.log(`BrainChina API listening on http://localhost:${port}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start BrainChina API:', error);
  process.exitCode = 1;
});

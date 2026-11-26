import { app } from './app.ts';
import { prisma } from './lib/prisma.ts';

const port = Number(process.env.PORT ?? 3000);

async function startServer(): Promise<void> {
  await prisma.$connect();

  app.listen(port, () => {
    console.log(`BrainChina API listening on http://localhost:${port}`);
  });
}

void startServer().catch((error: unknown) => {
  console.error('Failed to start BrainChina API:', error);
  process.exitCode = 1;
});

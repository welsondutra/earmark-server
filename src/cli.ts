import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PipelineService } from './pipeline/pipeline.service.js';

const USAGE = 'usage: node dist/cli.js run';

/** Runs once and exits, which is what a systemd timer wants. */
async function main(): Promise<void> {
  const command = process.argv[2];
  if (command !== 'run') {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['log', 'warn', 'error'] });
  try {
    const summary = await app.get(PipelineService).run();
    const failures = summary.process.failed.length + summary.covers.failed.length + summary.ingestProblems.length;
    if (failures > 0) process.exitCode = 1;
  } catch (error) {
    new Logger('cli').error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

await main();

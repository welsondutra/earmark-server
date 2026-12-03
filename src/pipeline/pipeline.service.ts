import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation.js';
import { CoverService, type CoverSummary } from '../covers/cover.service.js';
import { discoverEpisodes } from '../ingest/discovery.js';
import { IngestService } from '../ingest/ingest.service.js';
import { ProcessService, type ProcessSummary } from '../process/process.service.js';
import { PublishService, type PublishSummary } from '../publish/publish.service.js';

export interface PipelineSummary {
  discovered: number;
  ingestProblems: string[];
  process: ProcessSummary;
  covers: CoverSummary;
  publish: PublishSummary;
}

export const PIPELINE_CLOCK = Symbol('PIPELINE_CLOCK');

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name);

  constructor(
    private readonly ingest: IngestService,
    private readonly process: ProcessService,
    private readonly covers: CoverService,
    private readonly publish: PublishService,
    private readonly config: ConfigService<Env, true>,
    @Inject(PIPELINE_CLOCK) private readonly now: () => Date,
  ) {}

  /**
   * One full pass, safe to repeat every few minutes: find finished episodes, prepare them, draw covers
   * and release whatever is due. Each step only acts on work that is not done yet.
   */
  async run(): Promise<PipelineSummary> {
    const dir = this.config.get('EPISODES_DIR', { infer: true });
    if (!dir) throw new Error('EPISODES_DIR is not set, so there is nowhere to look for episodes');

    const found = await discoverEpisodes(dir);
    const ingestProblems = found.problems.map((problem) => `${problem.dir}: ${problem.reason}`);
    for (const problem of ingestProblems) this.logger.warn(problem);
    for (const episode of found.episodes) await this.ingest.ingest(episode);

    const process = await this.process.processDrafts();
    const covers = await this.covers.ensureCovers();
    const publish = await this.publish.publishDue(this.now());

    const summary = { discovered: found.episodes.length, ingestProblems, process, covers, publish };
    this.logger.log(
      `pass done: ${summary.discovered} found, ${process.ready.length} prepared, ${covers.podcasts + covers.episodes} covers, ${publish.published.length} released`,
    );
    return summary;
  }
}

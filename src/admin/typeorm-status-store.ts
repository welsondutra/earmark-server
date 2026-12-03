import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Episode } from '../catalog/episode.entity.js';
import type { StatusStore } from './status.store.js';

@Injectable()
export class TypeOrmStatusStore implements StatusStore {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async countByStatus(): Promise<Record<string, number>> {
    const rows = await this.dataSource
      .getRepository(Episode)
      .createQueryBuilder('episode')
      .select('episode.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('episode.status')
      .getRawMany<{ status: string; count: string }>();
    return Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
  }
}

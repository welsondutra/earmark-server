import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEpisodeSourceAudioFile1763600100000 implements MigrationInterface {
  name = 'AddEpisodeSourceAudioFile1763600100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "episodes" ADD "sourceAudioFile" varchar(255) NOT NULL DEFAULT 'episode.mp3'`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "episodes" DROP COLUMN "sourceAudioFile"`);
  }
}

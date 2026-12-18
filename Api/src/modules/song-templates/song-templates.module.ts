import { Module } from '@nestjs/common';
import { SongTemplatesController } from './song-templates.controller';
import { SongTemplatesService } from './song-templates.service';

@Module({
  controllers: [SongTemplatesController],
  providers: [SongTemplatesService],
  exports: [SongTemplatesService],
})
export class SongTemplatesModule {}

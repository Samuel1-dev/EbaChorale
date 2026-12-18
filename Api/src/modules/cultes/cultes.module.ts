import { Module } from '@nestjs/common';
import { CultesController } from './cultes.controller';
import { CultesService } from './cultes.service';

@Module({
  controllers: [CultesController],
  providers: [CultesService],
  exports: [CultesService],
})
export class CultesModule {}

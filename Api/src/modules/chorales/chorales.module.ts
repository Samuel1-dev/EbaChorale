import { Module } from '@nestjs/common';
import { ChoralesController } from './chorales.controller';
import { ChoralesService } from './chorales.service';

@Module({
  controllers: [ChoralesController],
  providers: [ChoralesService],
  exports: [ChoralesService],
})
export class ChoralesModule {}

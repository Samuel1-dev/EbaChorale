import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateChoirDto {
  @ApiPropertyOptional({ example: 'Chorale principale des cultes du matin' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class UpdateChoirPhotoDto {
  @ApiPropertyOptional({ nullable: true, description: 'UUID du fichier photo' })
  @IsOptional()
  @IsUUID()
  photoFileId!: string | null;
}

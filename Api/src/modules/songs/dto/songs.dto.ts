import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListSongsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isKnown?: boolean;
}

export class CreateSongDto {
  @ApiProperty({ example: 'Merveilleux Jésus' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ example: 'Compositeur EBA' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  composer?: string;

  @ApiProperty({
    description:
      'Si false (chant non connu), les paroles sont obligatoires.',
    default: true,
  })
  @IsBoolean()
  isKnown!: boolean;

  @ApiPropertyOptional({
    description: 'Facultatif pour chant connu, obligatoire pour chant non connu',
  })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  lyrics?: string;

  @ApiPropertyOptional({ description: 'UUID optionnel du fichier audio' })
  @IsOptional()
  @IsUUID()
  audioFileId?: string;

  @ApiPropertyOptional({
    description: 'UUID optionnel de la photo du chant (partition, pochette...)',
  })
  @IsOptional()
  @IsUUID()
  photoFileId?: string;

  @ApiPropertyOptional({ description: 'UUID optionnel de la vidéo du chant' })
  @IsOptional()
  @IsUUID()
  videoFileId?: string;

  @ApiPropertyOptional({ description: 'UUID du modèle de chant' })
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

export class UpdateSongDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  composer?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isKnown?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  lyrics?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  audioFileId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  photoFileId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  videoFileId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  templateId?: string | null;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;
}

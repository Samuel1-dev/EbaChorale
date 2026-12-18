import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FileCategory } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

export class UploadFileMetadataDto {
  @ApiProperty({ enum: FileCategory })
  @IsEnum(FileCategory)
  category!: FileCategory;

  @ApiPropertyOptional({
    description: 'UUID de la chorale si le fichier est rattaché à une chorale',
  })
  @IsOptional()
  @IsUUID()
  choirId?: string;
}

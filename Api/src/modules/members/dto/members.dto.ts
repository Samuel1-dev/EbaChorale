import { ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirRole } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class ListMembersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ChoirRole })
  @IsOptional()
  @IsEnum(ChoirRole)
  role?: ChoirRole;

  @ApiPropertyOptional({ example: 'Soprano' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  voicePart?: string;
}

export class UpdateMyChoirProfileDto {
  @ApiPropertyOptional({ example: 'Ténor' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  voicePart?: string;

  @ApiPropertyOptional({ example: 'Membre du pupitre ténor depuis 2022' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

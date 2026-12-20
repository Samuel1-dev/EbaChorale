import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirRole } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ALL_CHOIR_PERMISSIONS } from '../../../common/constants/permissions';

export class UpdateRolePermissionsDto {
  @ApiProperty({ type: [String], enum: ALL_CHOIR_PERMISSIONS })
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  permissions!: string[];
}

export class CreateChoirProfileDto {
  @ApiPropertyOptional({
    description:
      'UUID de la chorale (null/omis pour un profil global administrateur)',
  })
  @IsOptional()
  @IsUUID()
  choirId?: string | null;

  @ApiPropertyOptional({ example: 'CHEF_PUPITRE' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  @Matches(/^[A-Z][A-Z0-9_]{1,59}$/, {
    message: 'Profile code format invalid',
  })
  code?: string;

  @ApiProperty({ example: 'Chef de pupitre' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'Responsable d’un pupitre vocal' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ChoirRole, default: ChoirRole.MEMBER })
  @IsOptional()
  @IsEnum(ChoirRole)
  baseRole?: ChoirRole;

  @ApiProperty({ type: [String], enum: ALL_CHOIR_PERMISSIONS })
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  permissions!: string[];
}

export class UpdateChoirProfileDto {
  @ApiPropertyOptional({ example: 'Chef de pupitre principal' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ChoirRole })
  @IsOptional()
  @IsEnum(ChoirRole)
  baseRole?: ChoirRole;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [String], enum: ALL_CHOIR_PERMISSIONS })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  permissions?: string[];
}

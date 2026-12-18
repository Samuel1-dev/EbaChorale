import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AbsenceCode,
  AbsenceDeclarationStatus,
  AttendanceStatus,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class AttendanceItemDto {
  @ApiProperty()
  @IsUUID()
  membershipId!: string;

  @ApiProperty({ enum: AttendanceStatus })
  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class MarkAttendanceBatchDto {
  @ApiProperty({ type: [AttendanceItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => AttendanceItemDto)
  records!: AttendanceItemDto[];
}

export class DeclareAbsenceDto {
  @ApiProperty({ example: 'Déplacement professionnel impératif' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;

  @ApiPropertyOptional({ description: 'UUID optionnel de pièce justificative' })
  @IsOptional()
  @IsUUID()
  attachmentFileId?: string;
}

export class DecideAbsenceDto {
  @ApiProperty({
    enum: [
      AbsenceDeclarationStatus.APPROVED,
      AbsenceDeclarationStatus.REJECTED,
    ],
  })
  @IsEnum(AbsenceDeclarationStatus)
  decision!: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({
    enum: AbsenceCode,
    description:
      'Pour APPROVED: MV automatiquement. Pour REJECTED: MNV (par défaut) ou SA.',
  })
  @IsOptional()
  @IsEnum(AbsenceCode)
  absenceCode?: AbsenceCode;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}

export class ListDeclarationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: AbsenceDeclarationStatus })
  @IsOptional()
  @IsEnum(AbsenceDeclarationStatus)
  status?: AbsenceDeclarationStatus;
}

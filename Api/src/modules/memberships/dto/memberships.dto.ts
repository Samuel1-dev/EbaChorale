import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirRole, MembershipStatus } from '@prisma/client';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ALL_CHOIR_PERMISSIONS } from '../../../common/constants/permissions';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class RequestMembershipDto {
  @ApiPropertyOptional({ example: 'Soprano' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  voicePart?: string;

  @ApiPropertyOptional({ example: 'Chantre depuis 2021' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class ListMembershipsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MembershipStatus })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;
}

export class ApproveMembershipDto {
  @ApiPropertyOptional({ enum: ChoirRole, default: ChoirRole.MEMBER })
  @IsOptional()
  @IsEnum(ChoirRole)
  role?: ChoirRole;

  @ApiPropertyOptional({
    description: 'UUID optionnel d’un profil personnalisé de chorale',
  })
  @IsOptional()
  @IsUUID()
  profileId?: string;
}

export class RejectMembershipDto {
  @ApiPropertyOptional({ example: 'Profil incomplet' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class UpdateMembershipStatusDto {
  @ApiProperty({ enum: [MembershipStatus.ACTIVE, MembershipStatus.SUSPENDED] })
  @IsIn([MembershipStatus.ACTIVE, MembershipStatus.SUSPENDED])
  status!: MembershipStatus;
}

export class AssignMembershipRoleDto {
  @ApiPropertyOptional({ enum: ChoirRole })
  @IsOptional()
  @IsEnum(ChoirRole)
  role?: ChoirRole;

  @ApiPropertyOptional({
    nullable: true,
    description: 'UUID optionnel d’un profil personnalisé (null pour détacher)',
  })
  @IsOptional()
  @IsUUID()
  profileId?: string | null;
}

export class UpdateMemberPermissionsDto {
  @ApiPropertyOptional({
    type: [String],
    enum: ALL_CHOIR_PERMISSIONS,
    description: 'Permissions supplémentaires à accorder à ce membre',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  grant?: string[];

  @ApiPropertyOptional({
    type: [String],
    enum: ALL_CHOIR_PERMISSIONS,
    description: 'Permissions à retirer explicitement à ce membre',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  revoke?: string[];

  @ApiPropertyOptional({
    default: false,
    description:
      'Si true, réinitialise les surcharges individuelles du membre avant d’appliquer grant/revoke',
  })
  @IsOptional()
  @IsBoolean()
  resetToRole?: boolean;
}

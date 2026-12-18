import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChoirRole, MembershipStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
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
  @ApiProperty({ enum: ChoirRole })
  @IsEnum(ChoirRole)
  role!: ChoirRole;
}

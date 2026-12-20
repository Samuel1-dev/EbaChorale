import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ChoirRole,
  Gender,
  MembershipStatus,
  UserStatus,
} from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class AdminListUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsIn(Object.values(UserStatus))
  status?: UserStatus;
}

export class AdminUpdateUserStatusDto {
  @ApiProperty({ enum: [UserStatus.ACTIVE, UserStatus.DISABLED] })
  @IsIn([UserStatus.ACTIVE, UserStatus.DISABLED])
  status!: UserStatus;
}

export class AdminUpdateUserProfileDto {
  @ApiPropertyOptional({ example: 'Jean' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Dupont' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional({ example: '+2250700000000' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ enum: [Gender.MALE, Gender.FEMALE] })
  @IsOptional()
  @IsIn([Gender.MALE, Gender.FEMALE])
  gender?: Gender;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  profilePhotoFileId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isEmailVerified?: boolean;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}

export class AdminUpdateChoirDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  settings?: Record<string, unknown>;
}

export class AdminAssignPresidentDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;
}

export class AdminUpsertMembershipDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiPropertyOptional({ enum: ChoirRole })
  @IsOptional()
  @IsEnum(ChoirRole)
  role?: ChoirRole;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  profileId?: string | null;

  @ApiPropertyOptional({ enum: MembershipStatus, default: MembershipStatus.ACTIVE })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;

  @ApiPropertyOptional({ example: 'Ténor' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  voicePart?: string;

  @ApiPropertyOptional({ example: 'Membre du pupitre ténor' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class AdminUpdateMembershipDto {
  @ApiPropertyOptional({ enum: ChoirRole })
  @IsOptional()
  @IsEnum(ChoirRole)
  role?: ChoirRole;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  profileId?: string | null;

  @ApiPropertyOptional({ enum: MembershipStatus })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  voicePart?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}

export class AdminListProfilesQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  choirId?: string;
}

export class AdminListMembershipRequestsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filtrer par UUID de chorale' })
  @IsOptional()
  @IsUUID()
  choirId?: string;

  @ApiPropertyOptional({
    enum: MembershipStatus,
    default: MembershipStatus.PENDING,
  })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;
}

export class AdminListChoirMembershipsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MembershipStatus })
  @IsOptional()
  @IsEnum(MembershipStatus)
  status?: MembershipStatus;
}

export class AdminAuditLogsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  choirId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;
}

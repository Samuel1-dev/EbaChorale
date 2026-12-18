import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsIn } from 'class-validator';
import { ALL_CHOIR_PERMISSIONS } from '../../../common/constants/permissions';

export class UpdateRolePermissionsDto {
  @ApiProperty({ type: [String], enum: ALL_CHOIR_PERMISSIONS })
  @IsArray()
  @ArrayUnique()
  @IsIn(ALL_CHOIR_PERMISSIONS, { each: true })
  permissions!: string[];
}

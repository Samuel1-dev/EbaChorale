import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeviceType, Gender } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Jean' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName!: string;

  @ApiProperty({ example: 'Dupont' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName!: string;

  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: '+2250700000000' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @ApiProperty({ enum: [Gender.MALE, Gender.FEMALE], example: Gender.MALE })
  @IsIn([Gender.MALE, Gender.FEMALE])
  gender!: Gender;

  @ApiProperty({
    description:
      'Minimum 8 caractères avec au moins une majuscule, une minuscule et un chiffre',
    example: 'ChoraleEba2026!',
  })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Password complexity requirement not met',
  })
  password!: string;

  @ApiPropertyOptional({ description: 'UUID optionnel de photo de profil' })
  @IsOptional()
  @IsUUID()
  profilePhotoFileId?: string;
}

export class VerifyEmailDto {
  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/)
  otp!: string;
}

export class ResendOtpDto {
  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  email!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'ChoraleEba2026!' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ enum: DeviceType, default: DeviceType.ANDROID })
  @IsOptional()
  @IsEnum(DeviceType)
  deviceType?: DeviceType;

  @ApiPropertyOptional({ example: 'Samsung Galaxy S24 - Android 15' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  deviceInfo?: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional({
    description:
      'Refresh Token opaque (facultatif pour le Web si transmis via cookie HttpOnly)',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  refreshToken?: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  email!: string;
}

export class VerifyResetTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;

  @ApiProperty({ example: 'NouveauMotDePasse2026!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Password complexity requirement not met',
  })
  newPassword!: string;
}

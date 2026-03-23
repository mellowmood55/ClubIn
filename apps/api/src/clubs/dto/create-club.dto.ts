import { ClubCategory } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateClubDto {
  @IsString()
  @MinLength(3)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ClubCategory)
  category!: ClubCategory;

  @IsOptional()
  @IsString()
  requirements?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  leaderboardLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  memberTerm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  pointsTerm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  secretaryRoleDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  treasurerRoleDescription?: string;
}

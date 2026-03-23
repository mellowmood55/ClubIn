import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateClubBrandingDto {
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

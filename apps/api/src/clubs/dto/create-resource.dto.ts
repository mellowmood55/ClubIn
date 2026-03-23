import { IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class CreateResourceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @IsUrl({ require_tld: false })
  url!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  category!: string;

  @IsOptional()
  @IsString()
  eventId?: string;
}

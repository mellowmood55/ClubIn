import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RequestVerificationDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  referenceCode?: string;
}

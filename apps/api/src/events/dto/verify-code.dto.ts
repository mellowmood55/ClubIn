import { IsString, Matches } from 'class-validator';

export class VerifyCodeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be a 6-digit number' })
  code!: string;
}

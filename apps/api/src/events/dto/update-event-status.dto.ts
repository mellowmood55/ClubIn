import { IsBoolean } from 'class-validator';

export class UpdateEventStatusDto {
  @IsBoolean()
  isCheckInActive!: boolean;
}

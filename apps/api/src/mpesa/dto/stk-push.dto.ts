import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class StkPushDto {
  @IsUUID()
  clubId!: string;

  @IsUUID()
  eventId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^(?:\+254|254|0)?7\d{8}$/, {
    message: 'phoneNumber must be a valid Safaricom number',
  })
  phoneNumber!: string;
}

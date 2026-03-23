import { IsInt, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsString()
  @MinLength(2)
  comment!: string;
}

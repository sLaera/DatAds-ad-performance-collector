import { IsDate, IsString } from 'class-validator';

export class PollDataDto {
  @IsString()
  campaignId: string;
  @IsDate()
  startDate: Date;
  @IsDate()
  endDate: Date;
}

import { IsDate, IsEnum, IsOptional, IsString } from 'class-validator';
import { AdSource } from '../../dataModels/AdSource';

export class ApiPerformanceRequestDto {
  @IsOptional()
  @IsEnum(AdSource, {
    message: `platform must be one of: ${Object.values(AdSource).join(', ')}`,
  })
  platform?: AdSource;
  @IsOptional()
  @IsDate()
  date_from?: Date;
  @IsOptional()
  @IsDate()
  date_to?: Date;
  @IsOptional()
  @IsString()
  campaign_id?: string;
}

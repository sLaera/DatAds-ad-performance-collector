import {
  IsArray,
  IsDate,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';

export class FacebookApiElementDto {
  @IsString()
  campaign_id: string;

  @IsString()
  ad_id: string;

  @IsDate()
  date: string;

  @IsNumber()
  impressions: number;

  @IsNumber()
  clicks: number;

  @IsNumber()
  spend: number;

  @IsNumber()
  conversions: number;

  @IsNumber()
  revenue: number;
}

export class PagingDto {
  @IsOptional()
  @IsNumber()
  next?: number;
}

export class FacebookApiDto {
  @IsArray()
  data: FacebookApiElementDto[];

  @IsOptional()
  paging?: PagingDto;
}

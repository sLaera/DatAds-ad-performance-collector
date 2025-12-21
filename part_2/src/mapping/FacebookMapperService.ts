import { Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { FacebookApiDto, FacebookApiElementDto } from '../dtos/FacebookApiDto';
import { AdPerformance } from '../dataModels/AdPerformance';
import { AdSource } from '../dataModels/AdSource';

@Injectable()
export class FacebookMapperService {
  mapToAdPerformance(dto: FacebookApiDto): AdPerformance[] {
    return dto.data.map((element) => this.mapElement(element));
  }

  private mapElement(element: FacebookApiElementDto): AdPerformance {
    // plain to instance for class-validation
    return plainToInstance(AdPerformance, {
      date: new Date(element.date),
      impressions: element.impressions,
      clicks: element.clicks,
      spend: element.spend,
      conversions: element.conversions,
      revenue: element.revenue,
      source: AdSource.FACEBOOK,
      campaignId: element.campaign_id,
      adId: element.ad_id,
    });
  }
}

import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import Bottleneck from 'bottleneck';
import { FacebookApiDto } from './dtos/FacebookApiDto';
import { AxiosRequestConfig } from 'axios';
import { FacebookMapperService } from './mapping/FacebookMapperService';
import { AdSource } from './dataModels/AdSource';
import {
  AdPerformance,
  AdPerformanceDocument,
} from './dataModels/AdPerformance';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ApiClientService } from './utils/ApiClientService';
import { format } from 'date-fns';
import { ApiData } from './dtos/ApiData';

/**
 * NOTE: For the scope of this demo the polling and saving are
 * configured as 2 service functions.
 * In the real architecture the two functions will actually be 2 independent workers
 */
@Injectable()
class AppService {
  private limiter: Bottleneck;
  //Simple logger only for the goal of the demo
  private readonly logger = new Logger(AppService.name);

  constructor(
    @InjectModel(AdPerformance.name)
    private adPerformanceModel: Model<AdPerformanceDocument>,
    private readonly facebookMapperService: FacebookMapperService,
    private readonly apiClient: ApiClientService,
  ) {
    // In the real application Bottleneck will be configured for microservices with {datastore: 'ioredis'}
    this.limiter = new Bottleneck({
      minTime: (60 * 60 * 1000) / 200, //200 call each 60 minutes
      maxConcurrent: 1,
    });
  }

  async pollData(
    adApiSource: AdSource,
    campaignId: string,
    pageCursor: number,
    startDate: Date,
    endDate: Date,
  ): Promise<ApiData> {
    switch (adApiSource) {
      case AdSource.FACEBOOK: {
        const facebookData = await this.pollFacebook(
          campaignId,
          pageCursor,
          startDate,
          endDate,
        );
        this.logger.log(
          `Polling n.${facebookData.data.length} elements from facebook api`,
        );
        return {
          data: this.facebookMapperService.mapToAdPerformance(facebookData),
          nextPage: facebookData.paging?.next,
        };
      }
      case AdSource.GOOGLE:
      case AdSource.TIKTOK:
        throw new HttpException('Not implemented', HttpStatus.NOT_IMPLEMENTED);
    }
  }

  private async pollFacebook(
    campaignId: string,
    pageCursor: number,
    startDate: Date,
    endDate: Date,
  ): Promise<FacebookApiDto> {
    // header and params
    const config: AxiosRequestConfig = {
      headers: {
        'x-api-key': 'facebook_test_key_123',
      },
      params: {
        after: pageCursor,
        since: format(startDate, 'yyyy-MM-dd'),
        until: format(endDate, 'yyyy-MM-dd'),
        limit: 10, // Hardcoded limit just for the scope of the demo. Better to configure it
      },
    };

    // poll data from Facebook API
    return await this.limiter.schedule<FacebookApiDto>(() =>
      this.apiClient.callApi<FacebookApiDto>(
        AdSource.FACEBOOK,
        'api/v1/campaigns/' + campaignId + '/insights',
        config,
      ),
    );
  }

  async processData(data: AdPerformance[]): Promise<AdPerformance[]> {
    //compute fields
    data.forEach((adPerformance) => {
      adPerformance.ctr = adPerformance.clicks / adPerformance.impressions;
      adPerformance.cpc = adPerformance.spend / adPerformance.clicks;
      adPerformance.roas = adPerformance.revenue / adPerformance.spend;
    });

    //save to db
    try {
      //bulk write with upsert
      const operations = data.map((ad) => ({
        updateOne: {
          filter: {
            campaignId: ad.campaignId,
            adId: ad.adId,
            date: ad.date,
            source: ad.source,
          },
          update: { $set: ad },
          upsert: true,
        },
      }));
      const result = await this.adPerformanceModel.bulkWrite(operations);

      this.logger.log(`Upsert completed on ${result.upsertedCount} records`);
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';

      this.logger.error(`Failed to insert data into MongoDB: ${errorMessage}`);
      throw new HttpException(
        'Error saving performance data to database',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    return data;
  }
}

export default AppService;

import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  AdPerformance,
  AdPerformanceDocument,
} from '../dataModels/AdPerformance';
import { Model, QueryFilter } from 'mongoose';
import { AdSource } from '../dataModels/AdSource';
import { ApiPerformanceResponseDto } from './dto/ApiPerformanceResponseDto';

interface AggregationResult {
  total_impressions: number;
  total_clicks: number;
  total_spend: number;
  total_revenue: number;
  average_ctr: number;
  average_cpc: number;
  average_roas: number;
}

@Injectable()
export class ApiService {
  private readonly logger = new Logger(ApiService.name);

  constructor(
    @InjectModel(AdPerformance.name)
    private adPerformanceModel: Model<AdPerformanceDocument>,
  ) {}

  async computePerformances(
    platform?: AdSource,
    dateFrom?: Date,
    dateTo?: Date,
    campaignId?: string,
  ): Promise<ApiPerformanceResponseDto> {
    const match: QueryFilter<AdPerformance> = {};

    // --- create match filters ---
    if (platform) {
      match.source = platform;
    }

    if (campaignId) {
      match.campaignId = campaignId;
    }

    if (dateFrom || dateTo) {
      match.date = {};
      if (dateFrom) {
        match.date.$gte = dateFrom;
      }
      if (dateTo) {
        match.date.$lte = dateTo;
      }
    }

    // --- compute totals and avgs ---
    const results = await this.adPerformanceModel.aggregate<AggregationResult>([
      { $match: match },

      // compute aggregations
      {
        $group: {
          _id: null,
          total_impressions: { $sum: '$impressions' },
          total_clicks: { $sum: '$clicks' },
          total_spend: { $sum: '$spend' },
          total_revenue: { $sum: '$revenue' },
        },
      },

      // Averages are computed using the totals values. es. average_ctr = total_clicks/total_impressions
      {
        $project: {
          _id: 0,
          total_impressions: 1,
          total_clicks: 1,
          total_spend: 1,
          total_revenue: 1,
          average_ctr: {
            // divide 0 condition
            $cond: [
              { $gt: ['$total_impressions', 0] },
              { $divide: ['$total_clicks', '$total_impressions'] },
              0,
            ],
          },
          average_cpc: {
            $cond: [
              { $gt: ['$total_clicks', 0] },
              { $divide: ['$total_spend', '$total_clicks'] },
              0,
            ],
          },
          average_roas: {
            $cond: [
              { $gt: ['$total_spend', 0] },
              { $divide: ['$total_revenue', '$total_spend'] },
              0,
            ],
          },
        },
      },

      /*
      Note: If the average is intended as the simple arithmetic mean across all records (average per day),
      the aggregation should be implemented as follows:
      {
        $match: match
      },
      {
        $group: {
          _id: null,
          total_impressions: { $sum: '$impressions' },
          total_clicks: { $sum: '$clicks' },
          total_spend: { $sum: '$spend' },
          total_revenue: { $sum: '$revenue' },
          average_ctr: { $avg: '$ctr' },
          average_cpc: { $avg: '$cpc' },
          average_roas: { $avg: '$roas' }
        },
      }
      */
    ]);

    const result = results[0] || {
      total_impressions: 0,
      total_clicks: 0,
      total_spend: 0,
      total_revenue: 0,
      average_ctr: 0,
      average_cpc: 0,
      average_roas: 0,
    };

    return {
      data: result,
      filters_applied: {
        platform,
        date_from: dateFrom?.toISOString().split('T')[0],
        date_to: dateTo?.toISOString().split('T')[0],
      },
    };
  }
}

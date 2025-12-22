import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { Type } from 'class-transformer';
import { AdSource } from './AdSource';

export type AdPerformanceDocument = HydratedDocument<AdPerformance>;

@Schema({ timestamps: true }) // for createdAt and updatedAt
export class AdPerformance {
  @Type(() => Date)
  @Prop({ required: true, type: Date })
  date: Date;

  @Prop({ enum: AdSource, type: String, required: true })
  source: AdSource;

  @Prop({ required: true })
  campaignId: string;

  @Prop({ required: true })
  adId: string;

  //to be compatible with Google Apis
  @Prop({ required: false })
  adGroupId?: string;

  @Prop({ required: true, default: 0 })
  impressions: number;

  @Prop({ required: true, default: 0 })
  clicks: number;

  @Prop({ required: true, default: 0 })
  spend: number;

  @Prop({ required: true, default: 0 })
  conversions: number;

  @Prop({ required: false, default: 0 })
  revenue: number;

  @Prop({ required: true })
  ctr?: number;

  @Prop({ required: true })
  cpc?: number;

  @Prop({ required: true })
  roas?: number;
}

export const AdPerformanceSchema = SchemaFactory.createForClass(AdPerformance);

// index for google data
AdPerformanceSchema.index(
  {
    campaignId: 1,
    adId: 1,
    adGroupId: 1,
    date: 1,
    source: 1,
  },
  {
    unique: true,
    //apply only if adGroupId exists
    partialFilterExpression: { adGroupId: { $exists: true } },
  },
);

// index for other platforms
AdPerformanceSchema.index(
  {
    campaignId: 1,
    adId: 1,
    date: 1,
    source: 1,
  },
  {
    unique: true,
    partialFilterExpression: { adGroupId: { $exists: false } },
  },
);

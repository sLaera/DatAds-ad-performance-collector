import { Module } from '@nestjs/common';
import { ApiController } from './api.controller';
import { ApiService } from './api.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  AdPerformance,
  AdPerformanceSchema,
} from '../dataModels/AdPerformance';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: AdPerformance.name, schema: AdPerformanceSchema },
    ]),
  ],
  controllers: [ApiController],
  providers: [ApiService],
})
export class ApiModule {}

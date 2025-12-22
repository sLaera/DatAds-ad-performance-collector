import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import AppService from './app.service';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { MongooseModule } from '@nestjs/mongoose';
import { AdPerformance, AdPerformanceSchema } from './dataModels/AdPerformance';
import { FacebookMapperService } from './mapping/FacebookMapperService';
import { ApiClientService } from './utils/ApiClientService';
import { DatabaseModule } from './modules/DatabaseModule';
import { ApiModule } from './api/api.module';

@Module({
  imports: [
    ConfigModule.forRoot(),
    HttpModule,
    DatabaseModule,
    MongooseModule.forFeature([
      { name: AdPerformance.name, schema: AdPerformanceSchema },
    ]),
    ApiModule,
  ],
  controllers: [AppController],
  providers: [AppService, FacebookMapperService, ApiClientService],
})
export class AppModule {}

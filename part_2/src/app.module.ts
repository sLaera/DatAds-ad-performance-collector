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

@Module({
  imports: [
    ConfigModule.forRoot(),
    HttpModule,
    DatabaseModule,
    MongooseModule.forFeature([
      { name: AdPerformance.name, schema: AdPerformanceSchema },
    ]),
  ],
  controllers: [AppController],
  providers: [AppService, FacebookMapperService, ApiClientService],
})
export class AppModule {}

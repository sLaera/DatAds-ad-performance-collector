import { Controller, Get, Param, Query, ValidationPipe } from '@nestjs/common';
import AppService from './app.service';
import { AdSource } from './dataModels/AdSource';
import { AdPerformance } from './dataModels/AdPerformance';
import { PollDataDto } from './dtos/PollDataDto';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('poll-data/:source')
  async pollData(
    @Param() params: { source: AdSource },
    @Query(
      new ValidationPipe({
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidNonWhitelisted: true,
      }),
    )
    dto: PollDataDto,
  ): Promise<AdPerformance[]> {
    let pageCursor: number | undefined = 0;
    const uploadedData: AdPerformance[] = []; // For the scope of the demo the data is returned by the endpoint. This can be a problem for large amount of data
    do {
      const toProcessData: AdPerformance[] = [];
      // Collect a maximum of 100 pages. For the scope of the demo the number of pages is fixed
      for (let i = 0; i < 100; i++) {
        const data = await this.appService.pollData(
          params.source,
          dto.campaignId,
          pageCursor!,
          dto.startDate,
          dto.endDate,
        );
        toProcessData.push(...data.data);
        pageCursor = data.nextPage;
        //circle until doesn't have more data
        if (!data.nextPage) {
          break;
        }
      }

      // Save the collected pages
      uploadedData.push(...(await this.appService.processData(toProcessData)));
    } while (pageCursor);

    return uploadedData;
  }
}

// test/app.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppController } from '../src/app.controller';
import AppService from '../src/app.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  AdPerformance,
  AdPerformanceSchema,
} from '../src/dataModels/AdPerformance';
import { FacebookMapperService } from '../src/mapping/FacebookMapperService';
import { ApiClientService } from '../src/utils/ApiClientService';
import { Model } from 'mongoose';
import { getModelToken } from '@nestjs/mongoose';
import {
  closeMongodbConnection,
  TestDatabaseModule,
} from '../src/modules/TestDatabaseModule';
import { FacebookApiDto } from '../src/dtos/FacebookApiDto';

// Note: in order to run this test the minTime of the limiter should be lowered down (es.100ms).
// Normally it's better to set the timeLimiter with configurations editables via the code before run tests,
// but for the scope of this demo they are not configurable right now
describe('AppController (e2e)', () => {
  let app: INestApplication;
  let apiClientService: ApiClientService;
  let adPerformanceModel: Model<any>;

  const mockFacebookResponse: FacebookApiDto = {
    data: [
      {
        campaign_id: 'camp123',
        ad_id: 'ad456',
        date: '2024-01-01',
        impressions: 1000,
        clicks: 50,
        spend: 100,
        revenue: 500,
        conversions: 12,
      },
    ],
    paging: undefined, // No next page
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TestDatabaseModule,
        MongooseModule.forFeature([
          { name: AdPerformance.name, schema: AdPerformanceSchema },
        ]),
      ],
      controllers: [AppController],
      providers: [
        AppService,
        FacebookMapperService,
        {
          provide: ApiClientService,
          useValue: {
            callApi: jest.fn(),
          },
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    apiClientService = moduleFixture.get<ApiClientService>(ApiClientService);
    adPerformanceModel = moduleFixture.get(getModelToken(AdPerformance.name));
  });

  afterAll(async () => {
    await app.close();
    await closeMongodbConnection();
  });

  afterEach(async () => {
    await adPerformanceModel.deleteMany({});
    jest.clearAllMocks();
  });

  describe('/poll-data/:source (GET)', () => {
    it('should poll data and save to database without duplicates', async () => {
      jest
        .spyOn(apiClientService, 'callApi')
        .mockResolvedValue(mockFacebookResponse);

      // First call
      await request(app.getHttpServer())
        .get('/poll-data/facebook')
        .query({
          campaignId: 'camp123',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      const firstCount = await adPerformanceModel.countDocuments({});
      expect(firstCount).toBe(1);

      // Second call with same data
      await request(app.getHttpServer())
        .get('/poll-data/facebook')
        .query({
          campaignId: 'camp123',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      const secondCount = await adPerformanceModel.countDocuments({});
      expect(secondCount).toBe(1); // Still only 1 record
    });

    it('should handle pagination correctly', async () => {
      let callCount = 0;
      jest.spyOn(apiClientService, 'callApi').mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          return {
            ...mockFacebookResponse,
            paging: { next: 1 }, //mock pagination
          };
        }
        return Promise.resolve(mockFacebookResponse); // No next page
      });

      const response = await request(app.getHttpServer())
        .get('/poll-data/facebook')
        .query({
          campaignId: 'camp123',
          startDate: '2024-01-01',
          endDate: '2024-01-31',
        })
        .expect(200);

      expect(callCount).toBe(2); // Should make 2 calls due to pagination
      expect(response.body).toHaveLength(2); // Should return 2 records
    });

    //TODO: test pagination for more than 100 pages
  });
});

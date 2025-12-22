import { Test, TestingModule } from '@nestjs/testing';
import AppService from './app.service';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import {
  AdPerformance,
  AdPerformanceDocument,
  AdPerformanceSchema,
} from './dataModels/AdPerformance';
import { Model } from 'mongoose';
import { ApiClientService } from './utils/ApiClientService';
import { AdSource } from './dataModels/AdSource';
import { FacebookMapperService } from './mapping/FacebookMapperService';

// Mock data
const mockAdPerformance: AdPerformance = {
  conversions: 12,
  source: AdSource.FACEBOOK,
  campaignId: 'camp123',
  adId: 'ad456',
  date: new Date('2024-01-01'),
  impressions: 1000,
  clicks: 50,
  spend: 100,
  revenue: 500,
  ctr: 0,
  cpc: 0,
  roas: 0,
};

const mockFacebookResponse = {
  data: [
    {
      campaign_id: 'camp123',
      ad_id: 'ad456',
      date: '2024-01-01',
      impressions: 1000,
      clicks: 50,
      spend: 100,
      revenue: 500,
    },
  ],
  paging: {
    next: 1,
  },
};

describe('AppService', () => {
  let service: AppService;
  let mongod: MongoMemoryServer;
  let module: TestingModule;
  let adPerformanceModel: Model<AdPerformanceDocument>;
  let apiClientService: ApiClientService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();

    module = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri),
        MongooseModule.forFeature([
          { name: AdPerformance.name, schema: AdPerformanceSchema },
        ]),
      ],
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

    service = module.get<AppService>(AppService);
    adPerformanceModel = module.get<Model<AdPerformanceDocument>>(
      getModelToken(AdPerformance.name),
    );
    apiClientService = module.get<ApiClientService>(ApiClientService);
  });

  afterAll(async () => {
    await module?.close();
    await mongod.stop();
  });

  afterEach(async () => {
    await adPerformanceModel.deleteMany({});
    jest.clearAllMocks();
  });

  describe('processData', () => {
    it('should calculate CTR, CPC, and ROAS correctly', async () => {
      const data = [{ ...mockAdPerformance }];

      const result = await service.processData(data);

      expect(result[0].ctr).toBe(0.05); // 50/1000
      expect(result[0].cpc).toBe(2); // 100/50
      expect(result[0].roas).toBe(5); // 500/100
    });

    it('should save new data to database', async () => {
      const data = [{ ...mockAdPerformance }];

      await service.processData(data);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(1);
      expect(savedData[0].campaignId).toBe('camp123');
      expect(savedData[0].adId).toBe('ad456');
    });

    it('should NOT create duplicates when processing same data twice', async () => {
      const data = [{ ...mockAdPerformance }];

      // First insert
      await service.processData(data);

      // Second insert with same data
      await service.processData(data);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(1); // Should still be only 1 record
    });

    it('should update existing record', async () => {
      const data = [{ ...mockAdPerformance }];

      // First insert
      await service.processData(data);

      // Update with different metrics
      const updatedData = [
        {
          ...mockAdPerformance,
          impressions: 2000,
          clicks: 100,
          spend: 200,
          revenue: 1000,
        },
      ];

      await service.processData(updatedData);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(1);
      expect(savedData[0].impressions).toBe(2000);
      expect(savedData[0].clicks).toBe(100);
      expect(savedData[0].spend).toBe(200);
      expect(savedData[0].revenue).toBe(1000);
      expect(savedData[0].ctr).toBe(0.05); // 100/2000
    });

    it('should create separate records for different dates', async () => {
      const data1 = [{ ...mockAdPerformance, date: new Date('2024-01-01') }];
      const data2 = [{ ...mockAdPerformance, date: new Date('2024-01-02') }];

      await service.processData(data1);
      await service.processData(data2);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(2);
    });

    it('should create separate records for different adIds', async () => {
      const data1 = [{ ...mockAdPerformance, adId: 'ad456' }];
      const data2 = [{ ...mockAdPerformance, adId: 'ad789' }];

      await service.processData(data1);
      await service.processData(data2);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(2);
    });

    it('should handle bulk insert of multiple records', async () => {
      const data = [
        { ...mockAdPerformance, adId: 'ad1' },
        { ...mockAdPerformance, adId: 'ad2' },
        { ...mockAdPerformance, adId: 'ad3' },
      ];

      await service.processData(data);

      const savedData = await adPerformanceModel.find({});
      expect(savedData).toHaveLength(3);
    });

    it('should handle partial duplicates in bulk insert', async () => {
      // First insert
      await service.processData([
        { ...mockAdPerformance, adId: 'ad1' },
        { ...mockAdPerformance, adId: 'ad2' },
      ]);

      // Second insert with one duplicate and one new
      await service.processData([
        { ...mockAdPerformance, adId: 'ad2', impressions: 2000 }, // duplicate, should update
        { ...mockAdPerformance, adId: 'ad3' }, // new
      ]);

      const savedData = await adPerformanceModel.find({}).sort({ adId: 1 });
      expect(savedData).toHaveLength(3);

      const ad2 = savedData.find((ad) => ad.adId === 'ad2');
      expect(ad2?.impressions).toBe(2000); // Should be updated
    });
  });

  describe('Rate Limiting', () => {
    beforeEach(() => {
      jest
        .spyOn(apiClientService, 'callApi')
        .mockResolvedValue(mockFacebookResponse);
    });

    it('should respect rate limit of 200 calls per hour', async () => {
      // Makes 5 calls and compute the time between calls. If in 10% of tolerance the rate limit is satisfied
      const startTime = Date.now();
      const callsToMake = 3;

      const promises = Array(callsToMake)
        .fill(null)
        .map(() =>
          service.pollData(
            AdSource.FACEBOOK,
            'camp123',
            0,
            new Date('2024-01-01'),
            new Date('2024-01-31'),
          ),
        );

      await Promise.all(promises);
      const endTime = Date.now();
      const elapsedTime = endTime - startTime;

      // Rate limit 200 call/h, minTime = 18000ms
      const expectedMinTime = (callsToMake - 1) * 18000;

      expect(elapsedTime).toBeGreaterThanOrEqual(expectedMinTime * 0.9); // tollerance 10%
    }, 60000);
  });

  describe('pollData', () => {
    it('should pass correct parameters to Facebook API', async () => {
      const callApiSpy = jest
        .spyOn(apiClientService, 'callApi')
        .mockResolvedValue(mockFacebookResponse);

      await service.pollData(
        AdSource.FACEBOOK,
        'camp123',
        5,
        new Date('2024-01-01'),
        new Date('2024-01-31'),
      );

      expect(callApiSpy).toHaveBeenCalledWith(
        AdSource.FACEBOOK,
        `api/v1/campaigns/camp123/insights`,
        {
          headers: {
            'x-api-key': 'facebook_test_key_123',
          },
          params: {
            after: 5,
            since: '2024-01-01',
            until: '2024-01-31',
            limit: 10,
          },
        },
      );
    }, 20000); // await for the rate limiting

    it('should poll Facebook data and map correctly', async () => {
      jest
        .spyOn(apiClientService, 'callApi')
        .mockResolvedValue(mockFacebookResponse);

      const result = await service.pollData(
        AdSource.FACEBOOK,
        'camp123',
        0,
        new Date('2024-01-01'),
        new Date('2024-01-31'),
      );

      expect(result.data).toHaveLength(1);
      expect(result.data[0].campaignId).toBe('camp123');
      expect(result.nextPage).toBe(1);
    }, 20000); // await for the rate limiting
  });
});

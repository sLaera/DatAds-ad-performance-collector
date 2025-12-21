import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import AppService from './app.service';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { HttpModule } from '@nestjs/axios';
import { AdPerformance, AdPerformanceSchema } from './dataModels/AdPerformance';
import { Model } from 'mongoose';

describe('AppController', () => {
  let controller: AppController;
  let mongod: MongoMemoryServer;
  let module: TestingModule;

  beforeAll(async () => {
    //create new db for tests
    mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();

    module = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(uri),
        HttpModule,
        MongooseModule.forFeature([
          { name: AdPerformance.name, schema: AdPerformanceSchema },
        ]),
      ],
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  afterAll(async () => {
    await module.close();
    await mongod.stop();
  });

  afterEach(async () => {
    const model = module.get<Model<AdPerformance>>(
      getModelToken(AdPerformance.name),
    );
    await model.deleteMany({});
  });

  it('should save ad performance data', async () => {
    // Il tuo test qui
  });
});

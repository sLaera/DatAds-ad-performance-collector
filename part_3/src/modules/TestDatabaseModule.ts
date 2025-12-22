import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongodb: MongoMemoryServer;

@Module({
  imports: [
    //use mongo db in memory as a simple test db
    MongooseModule.forRootAsync({
      useFactory: async () => {
        const logger = new Logger('app.modules');
        mongodb = await MongoMemoryServer.create();
        const mongoUri = mongodb.getUri();
        logger.log(mongoUri);
        return {
          uri: mongoUri,
        };
      },
    }),
  ],
})
export class TestDatabaseModule {}

export const closeMongodbConnection = async () => {
  if (mongodb) await mongodb.stop();
};

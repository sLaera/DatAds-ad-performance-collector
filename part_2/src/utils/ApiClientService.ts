import { HttpService } from '@nestjs/axios';
import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AxiosError, AxiosRequestConfig } from 'axios';
import { firstValueFrom, throwError, timer } from 'rxjs';
import { catchError, retry } from 'rxjs/operators';
import { AdSource } from '../dataModels/AdSource';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ApiClientService {
  private readonly logger = new Logger(ApiClientService.name);

  constructor(
    private readonly httpService: HttpService,
    private configService: ConfigService,
  ) {}

  async callApi<T>(
    source: AdSource,
    relativeUrl: string,
    config?: AxiosRequestConfig,
  ): Promise<T> {
    const baseUrl: string = this.configService.get<string>('API_BASE_URL')!;
    const response = await firstValueFrom(
      this.httpService.get<T>(`${baseUrl}/${relativeUrl}`, config).pipe(
        // Retry strategy with exponential backoff for 3 times (for the scope of the demo the number of retry is not configurable)
        retry({
          count: 3,
          delay: (error: AxiosError, retryCount) => {
            // Client errors: no retry
            if (
              error.response &&
              error.response.status >= 400 &&
              error.response.status < 500
            ) {
              return throwError(() => error);
            }
            // exp back off -> 1000ms * 2^(retryCount - 1)
            const delayMs = 1000 * Math.pow(2, retryCount - 1);
            this.logger.warn(
              `API ${source} error. Retry ${retryCount}/3. Delay: ${delayMs}ms`,
            );

            // For the scope of the demo the retry is handled by the same service function,
            // in the real-like project a new ingestion job will be pushed to the job queue with the delay and with the info about the retry
            return timer(delayMs);
          },
        }),
        catchError((error: AxiosError) => {
          this.logger.error(
            error.response?.data || 'No error data',
            error.stack,
          );

          throw new HttpException(
            `An error occurred while calling ${source} API`,
            HttpStatus.INTERNAL_SERVER_ERROR,
          );
        }),
      ),
    );

    return response.data;
  }
}

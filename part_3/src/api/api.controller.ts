import {
  BadRequestException,
  Controller,
  Get,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { ApiPerformanceRequestDto } from './dto/ApiPerformanceRequestDto';
import { ApiPerformanceResponseDto } from './dto/ApiPerformanceResponseDto';
import { ApiService } from './api.service';

@Controller('api')
export class ApiController {
  constructor(private readonly apiService: ApiService) {}

  @Get('performance')
  async getPerformance(
    @Query(
      new ValidationPipe({
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        forbidNonWhitelisted: true,
      }),
    )
    dto: ApiPerformanceRequestDto,
  ): Promise<ApiPerformanceResponseDto> {
    // Put here for simplicity. Should be handled by a custom class-validator
    if (dto.date_from && dto.date_to && dto.date_from > dto.date_to) {
      throw new BadRequestException(
        'date_from must be earlier than or equal to date_to',
      );
    }

    return this.apiService.computePerformances(
      dto.platform,
      dto.date_from,
      dto.date_to,
      dto.campaign_id,
    );
  }
}

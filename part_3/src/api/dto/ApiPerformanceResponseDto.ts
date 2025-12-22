export class ApiPerformanceDataDto {
  total_impressions: number;
  total_clicks: number;
  total_spend: number;
  total_revenue: number;
  average_ctr: number;
  average_cpc: number;
  average_roas: number;
}

export class ApiPerformanceFiltersAppliedDto {
  platform?: string;
  date_from?: string;
  date_to?: string;
}

export class ApiPerformanceResponseDto {
  data: ApiPerformanceDataDto;
  filters_applied: ApiPerformanceFiltersAppliedDto;
}

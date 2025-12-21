/*
Normalized object with data get by the API
 */
import { AdPerformance } from '../dataModels/AdPerformance';

export interface ApiData {
  data: AdPerformance[];
  nextPage?: number;
}

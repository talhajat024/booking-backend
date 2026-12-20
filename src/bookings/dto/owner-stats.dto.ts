import { IsIn, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export const STATS_PERIODS = [7, 30, 90] as const;

export class OwnerStatsDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn(STATS_PERIODS)
  days?: number;
}
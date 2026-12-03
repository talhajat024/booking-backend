import { IsIn, IsOptional, IsString } from 'class-validator';
import { BUSINESS_CATEGORIES } from '../../businesses/business-category';
import type { BusinessCategory } from '../../businesses/business-category';

export class SearchServicesDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsIn(BUSINESS_CATEGORIES)
  category?: BusinessCategory;
}
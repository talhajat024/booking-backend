import { IsIn, IsOptional, IsString,Min,Max,IsNumber, IsInt,MaxLength } from 'class-validator';
import {Type} from 'class-transformer';
import { BUSINESS_CATEGORIES } from '../../businesses/business-category';
import type { BusinessCategory } from '../../businesses/business-category';
import { SORT_OPTIONS } from '../sort-options';
import type { SortOption } from '../sort-options';

export class SearchServicesDto {
  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsIn(BUSINESS_CATEGORIES)
  category?: BusinessCategory;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @Type(()=> Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(()=> Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(()=> Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @IsOptional()
  @IsIn(SORT_OPTIONS)
  sort?: SortOption;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
  
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

} 
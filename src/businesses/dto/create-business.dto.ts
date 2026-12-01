import { IsNotEmpty, IsOptional, IsString,IsIn } from 'class-validator';
import { BUSINESS_CATEGORIES } from '../business-category';
import type { BusinessCategory } from '../business-category';

export class CreateBusinessDto {
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(BUSINESS_CATEGORIES)
  category?: BusinessCategory;
}
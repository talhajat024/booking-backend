import { IsNotEmpty, IsOptional, IsString,IsIn, MaxLength } from 'class-validator';
import { BUSINESS_CATEGORIES } from '../business-category';
import type { BusinessCategory } from '../business-category';

export class CreateBusinessDto {

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(BUSINESS_CATEGORIES)
  category?: BusinessCategory;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;
}
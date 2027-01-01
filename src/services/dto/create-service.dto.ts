import {IsIn,IsInt,IsNotEmpty,IsNumber,IsOptional,IsString,MaxLength,Min} from 'class-validator';
import { PRICE_UNITS } from '../price-unit';
import type { PriceUnit } from '../price-unit';

export class CreateServiceDto{
    @IsNotEmpty()
    @MaxLength(150)
    name:string;

    @IsInt()
    @Min(5)
    durationMinutes:number;

    @IsNumber({maxDecimalPlaces:2})
    @Min(0)
    price:number;

    @IsOptional()
    @IsIn(PRICE_UNITS)
    priceUnit?: PriceUnit;

        @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string;

}
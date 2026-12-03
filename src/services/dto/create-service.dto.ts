import {IsIn,IsInt,IsNotEmpty,IsNumber,IsOptional,Min} from 'class-validator';
import { PRICE_UNITS } from '../price-unit';
import type { PriceUnit } from '../price-unit';

export class CreateServiceDto{
    @IsNotEmpty()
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

}
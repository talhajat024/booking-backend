import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class GoogleLoginDto {
    @IsString()
    @IsNotEmpty()
    credential: string;

    @IsOptional()
    @IsIn(['owner', 'customer'])
    role?: 'owner' | 'customer';
}
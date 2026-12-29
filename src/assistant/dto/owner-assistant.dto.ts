import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class OwnerAssistantDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    text: string;
}
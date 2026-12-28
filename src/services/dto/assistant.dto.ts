import { Type } from 'class-transformer';
import { ArrayMaxSize,IsArray,IsIn,IsOptional,IsString,MaxLength,ValidateNested } from 'class-validator';
import { SmartSearchDto } from './smart-search.dto';

export class ChatTurnDto {

    @IsIn(['user','ai'])
    from:'user' | 'ai';

    @IsString()
    @MaxLength(1000)
    text:string;

}

export class AssistantDto extends SmartSearchDto {
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(6)
    @ValidateNested({ each: true })
    @Type(() => ChatTurnDto) // tells Nest which class to validate each item with
    history?: ChatTurnDto[];
}
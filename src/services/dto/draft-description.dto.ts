import { IsNotEmpty,IsString,MaxLength } from "class-validator";

export class DraftDescriptionDto{
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name:string;
}
import { Injectable,Logger,ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GoogleGenAI } from "@google/genai";

@Injectable()
export class AiService{
    private readonly logger = new Logger(AiService.name);
    private readonly client:GoogleGenAI;
    private readonly model:string;

    constructor(config:ConfigService){
        this.client = new GoogleGenAI({apiKey: config.get<string>('GEMINI_API_KEY')})
        this.model = config.get<string>('GEMINI_MODEL') || 'gemini-3.8-flash';
    }

    async generateText(instruction:string,input:string):Promise<string>{
        try{
            const result = await this.client.interactions.create({
                model: this.model,
                system_instruction: instruction,
                input,
                store: false,
            });
            const text = result.output_text?.trim();
            if (!text) throw new Error('Empty model response');
            return text;
        }
        catch(err){
            this.logger.error(err);
            throw new ServiceUnavailableException('AI is unavailable right now. Try again shortly.');
        }
    }
}
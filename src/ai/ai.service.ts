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


    async generateText(instruction: string, input: string): Promise<string> {
        return this.generate(instruction, input, (text) => text);
    }

    async generateJson(instruction: string, input: string, schema: Record<string, unknown>): Promise<unknown> {
        return this.generate<unknown>(instruction, input, (text) => JSON.parse(text), schema);
    }

    private async generate<T>(
        instruction: string,
        input: string,
        parse: (text: string) => T,
        schema?: Record<string, unknown>,
    ): Promise<T> {
        try {
            const result = await this.client.interactions.create({
                model: this.model,
                system_instruction: instruction,
                input,
                store: false,
                response_format: schema
                    ? { type: 'text', mime_type: 'application/json', schema }
                    : undefined,
            });
            const text = result.output_text?.trim();
            if (!text) throw new Error('Empty model response');
            return parse(text);
        } catch (err) {
            this.logger.error(err instanceof Error ? err.message : String(err));
            throw new ServiceUnavailableException('AI is unavailable right now. Try again shortly.');
        }
    }
    
    
}
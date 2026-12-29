import { Injectable,Logger,ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { GoogleGenAI, InteractionStatus, type Interactions } from "@google/genai";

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

    async askWithTool(
        instruction:string,
        message:string,
        tools:Interactions.Function[],
        run:(name:string,args:Record<string,unknown>)=> Promise<unknown>,
    ): Promise<string> {
        const history : Interactions.Step[]=[
            { type: 'user_input', content: [{ type: 'text', text: message }] },
        ];
        try{
            // at most 4 rounds so it cannot loop forever
            for (let turn = 0; turn < 6; turn++) {
                const result = await this.client.interactions.create({
                    model: this.model, system_instruction: instruction,
                    input: history, tools, store: false,
                });
                const steps = result.steps ?? [];
                history.push(...steps);
                const calls = steps.filter((s) => s.type === 'function_call');
                if (calls.length === 0) {
                    const text = result.output_text?.trim();
                    if (!text) throw new Error('Empty model response');
                    return text;
                }
                for (const call of calls) {
                    this.logger.log(`Tool: ${call.name} ${JSON.stringify(call.arguments)}`);
                    const output = await run(call.name, call.arguments);
                    history.push({
                        type: 'function_result', name: call.name, call_id: call.id,
                        result: [{ type: 'text', text: JSON.stringify(output) }],
                    });
                }
            }
            throw new Error('Too many tool calls');
        }catch (err) {
            this.logger.error(err instanceof Error ? err.message : String(err));
            throw new ServiceUnavailableException('AI is unavailable right now. Try again shortly.');
        }
    }
    
}
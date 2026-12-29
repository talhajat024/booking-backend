import { Injectable,HttpException } from "@nestjs/common";
import { AiService } from "../ai/ai.service";
import { AssistantDto } from "../services/dto/assistant.dto";
import { buildSearchSchema,parseSearchFilters } from "../services/search-prompt";
import { ServicesService } from "../services/services.service";
import type { ServiceListItem } from "../services/services.service";
import { BookingsService } from '../bookings/bookings.service';
import { formatLocal, nowLocal } from '../bookings/booking-time.util';
import { OwnerAssistantDto } from './dto/owner-assistant.dto';

@Injectable()
export class AssistantService{

    constructor(private servicesService:ServicesService,
        private bookingsService: BookingsService,private aiService:AiService){}

    async assist(dto: AssistantDto): Promise<{ reply: string; services: ServiceListItem[]; proposal: { serviceId: number; start: string } | null }> {
        const cities = await this.servicesService.listCities();
        const found = new Map<number, ServiceListItem>(); // no duplicates if the AI searches twice
        let proposal:{serviceId:number;start:string} | null =null;
        const input = JSON.stringify({ history: dto.history ?? [], question: dto.text });

        // the AI doesn't know the date, so "tomorrow" means nothing without this
        const now = nowLocal();
        const weekday = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
        const today = `${weekday}, ${formatLocal(now).slice(0, 10)}`;

        const reply = await this.aiService.askWithTool(
            `You help customers find services. Today is ${today}.
            Always use find_services before naming any. Mention only services it returns, with their prices.
            For free times, use find_services to get the service id, then get_free_slots.
            Prices are in US dollars. Always write them with the sign, like $25.
            Never guess times. Give at most 5, and say if there are more.
            When the customer picks a time, call propose_booking, then tell them to press Confirm.
            Reply in under 60 words, as plain text.
            The input is JSON. Answer "question", using "history" only to understand what it refers to.`,
            input,
            [
                {
                    type: 'function',
                    name: 'find_services',
                    description: 'Search the services on this marketplace.',
                    parameters: buildSearchSchema(cities),
                },
                {
                    type: 'function',
                    name: 'get_free_slots',
                    description: 'List the free start times of one service on one date.',
                    parameters: {
                        type: 'object',
                        properties: {
                            serviceId: { type: 'integer', description: 'The id returned by find_services.' },
                            date: { type: 'string', description: 'YYYY-MM-DD' },
                        },
                        required: ['serviceId', 'date'],
                    },
                },
                {
                    type:'function',
                    name:'propose_booking',
                    description:'Propose one free slot for the customer to confirm. Does not book.',
                    parameters:{
                        type: 'object',
                        properties: {
                            serviceId: { type: 'integer' },
                            start: { type: 'string', description: 'Exactly as returned by get_free_slots.' },
                        },
                        required: ['serviceId', 'start'],
                    },
                },
            ],
            async (name, args) => {
                if (name === 'find_services') return this.findServices(args, cities, found);
                if (name === 'get_free_slots') return this.freeSlots(args);
                if (name === 'propose_booking') {
                    const result = await this.checkProposal(args);
                    if (result.serviceId !== undefined && result.start !== undefined) {
                        proposal = { serviceId: result.serviceId, start: result.start };
                    }
                    return result;
                }
                return { error: 'Unknown tool' };
            },
        );
        return { reply, services: [...found.values()], proposal };
    }

    private async findServices(args:Record<string,unknown>,cities:string[],found:Map<number,ServiceListItem>){
        const page = await this.servicesService.search({ ...parseSearchFilters(args, cities), limit: 5 });
        page.items.forEach((s) => found.set(s.id, s));
        return page.items.map(({ id, name, price, priceUnit, businessName, businessCity, avgRating }) =>
            ({ id, name, price, priceUnit, businessName, businessCity, avgRating }));
    }

    private async freeSlots(args: Record<string, unknown>) {
        const { serviceId, date } = args;
        if (typeof serviceId !== 'number' || !Number.isInteger(serviceId) ||
            typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return { error: 'serviceId or date is invalid' };
        }
        try {
            const slots = await this.bookingsService.getFreeSlots(serviceId, date);
            // return { date, freeStartTimes: slots.map((s) => s.start) };
            return { date, freeStartTimes: slots.map((s) => `${date} ${s.start}`) };
        } catch (err) {
            return { error: (err as Error).message };
        }
    }

    private async checkProposal(args:Record<string,unknown>){
        const {serviceId,start}=args;
        if(typeof serviceId !== 'number' || !Number.isInteger(serviceId) || typeof start !== 'string'){
            return { error: 'serviceId or start is invalid' };
        }
        try{
            const wanted = start.replace('T', ' ').slice(0, 16);
            const date = wanted.slice(0, 10);
            const slots = await this.bookingsService.getFreeSlots(serviceId, date);
            if (!slots.some((s) => `${date} ${s.start}` === wanted)) return { error: 'That slot is not free' };
            return { ok: true, serviceId, start: wanted };
        }
        catch(err){
            return { error: (err as Error).message };
        }
    }

    private toToolError(err: unknown): { error: string } {
    if (err instanceof HttpException) return { error: err.message };
    console.error(err);
    return { error: 'Could not check slots right now' };
    }

    async assistOwner(ownerId: number, dto: OwnerAssistantDto): Promise<{ reply: string }> {
        const [stats, topServices] = await Promise.all([
            this.bookingsService.getOwnerStats(ownerId, 30),
            this.bookingsService.getOwnerTopServices(ownerId, 30),
        ]);
        const input = JSON.stringify({
            question: dto.text,
            last30Days: stats,
            topServices: topServices.map(({ name, bookings }) => ({ name, bookings })),
        });
        const reply = await this.aiService.generateText(
            `You help a business owner understand their bookings.
            Answer "question" using only the numbers given. If they don't cover it, say so.
            Reply in under 60 words, as plain text.`,
            input,
        );
        return { reply };
    }


}


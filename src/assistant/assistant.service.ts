import { Injectable } from "@nestjs/common";
import { AiService } from "../ai/ai.service";
import { AssistantDto } from "../services/dto/assistant.dto";
import { buildSearchSchema,parseSearchFilters } from "../services/search-prompt";
import { ServicesService } from "../services/services.service";
import type { ServiceListItem } from "../services/services.service";
import { BookingsService } from '../bookings/bookings.service';
import { formatLocal, nowLocal } from '../bookings/booking-time.util';

@Injectable()
export class AssistantService{

    constructor(private servicesService:ServicesService,
        private bookingsService: BookingsService,private aiService:AiService){}

    async assist(dto: AssistantDto): Promise<{ reply: string; services: ServiceListItem[] }> {
        const cities = await this.servicesService.listCities();
        const found = new Map<number, ServiceListItem>(); // no duplicates if the AI searches twice
        const input = JSON.stringify({ history: dto.history ?? [], question: dto.text });

        // the AI doesn't know the date, so "tomorrow" means nothing without this
        const now = nowLocal();
        const weekday = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
        const today = `${weekday}, ${formatLocal(now).slice(0, 10)}`;

        const reply = await this.aiService.askWithTool(
            `You help customers find services. Today is ${today}.
            Always use find_services before naming any. Mention only services it returns, with their prices.
            For free times, use find_services to get the service id, then get_free_slots.
            Never guess times. Give at most 5, and say if there are more.
            You cannot book. Tell the customer to book from View Details.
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
            ],
            async (name, args) => {
                if (name === 'find_services') return this.findServices(args, cities, found);
                if (name === 'get_free_slots') return this.freeSlots(args);
                return { error: 'Unknown tool' };
            },
        );
        return { reply, services: [...found.values()] };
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
            return { date, freeStartTimes: slots.map((s) => s.start) };
        } catch (err) {
            return { error: (err as Error).message };
        }
    }


}


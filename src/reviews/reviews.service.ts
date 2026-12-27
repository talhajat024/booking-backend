import { BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Review } from "./review.entity";
import { Booking } from "../bookings/booking.entity";
import { User } from "../users/user.entity";
import { CreateReviewDto } from "./dto/create-review.dto";
import { formatLocal,nowLocal } from "../bookings/booking-time.util";
import { AiService } from "../ai/ai.service";
import { SUMMARY_PROMPT } from "./summary-prompt";

export type ReviewListItem = {
    id:number;
    rating:number;
    comment:string | null;
    createdAt:string;
    customerName:string;
}

@Injectable()
export class ReviewsService {
    constructor(
        @InjectRepository(Review) private reviews:Repository<Review>,
        @InjectRepository(Booking) private bookings:Repository<Booking>,
        private aiService:AiService
    ) {}

    private summaries = new Map<number, { key: string; summary: string }>();

    async create(customerId:number, dto:CreateReviewDto){
        const booking = await this.bookings.findOneBy({id:dto.bookingId});
        if(!booking) throw new NotFoundException('Booking not found');
        if(booking.customerId !== customerId) throw new ForbiddenException('Not your booking');
        if(booking.status === 'cancelled'){
            throw new BadRequestException("Cancelled bookings can't be reviewed.");
        }
        if(booking.endTime >= formatLocal(nowLocal())) {
            throw new BadRequestException('You can only review completed bookings');
        }
        const review = this.reviews.create({
            bookingId:booking.id,
            customerId,
            serviceId:booking.serviceId,
            rating:dto.rating,
            comment:dto.comment?.trim() || null,
        });

        try{
            return await this.reviews.save(review);
        }
        catch(err){
            const code = (err as {driverError?:{code?:string}}).driverError?.code;
            if (code === '23505') throw new ConflictException('You already reviewed this booking');
            throw err;
        }
    }

    findByService(serviceId:number):Promise<ReviewListItem[]>{
        return this.reviews
      .createQueryBuilder('r')
      .innerJoin(User, 'u', 'u.id = r.customerId')
      .select('r.id', 'id')
      .addSelect('r.rating', 'rating')
      .addSelect('r.comment', 'comment')
      .addSelect('r.createdAt', 'createdAt')
      .addSelect('u.name', 'customerName')
      .where('r.serviceId = :serviceId', { serviceId })
      .orderBy('r.createdAt', 'DESC')
      .limit(50)
      .getRawMany<ReviewListItem>();
    }

     async summarise(serviceId: number): Promise<{ summary: string | null }> {
        const all = await this.findByService(serviceId);
        const written = all.filter((r) => r.comment);
        if (written.length < 3) return { summary: null };

        // ask the AI again only when the reviews have changed
        const key = `${written.length}-${written[0].id}`;
        const saved = this.summaries.get(serviceId);
        if (saved?.key === key) return { summary: saved.summary };

        // send ratings and comments only, not customer names
        const input = JSON.stringify(written.map(({ rating, comment }) => ({ rating, comment })));
        const summary = await this.aiService.generateText(SUMMARY_PROMPT, input);
        this.summaries.set(serviceId, { key, summary });
        return { summary };
    }
}
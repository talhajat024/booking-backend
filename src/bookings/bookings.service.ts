import { BadRequestException,ConflictException ,Injectable, NotFoundException,ForbiddenException } from '@nestjs/common';
import {InjectRepository} from "@nestjs/typeorm";
import { Between, Not } from 'typeorm';
import {Repository} from "typeorm/repository/Repository";
import { Booking } from './booking.entity';
import {CreateBookingDto} from "./dto/create-booking.dto";
import {ServicesService} from "../services/services.service";
import {AvailabilityService} from "../availability/availability.service";
import { parseLocal,formatLocal,nowLocal } from './booking-time.util';
import { BusinessesService } from '../businesses/businesses.service';
import { Service } from '../services/service.entity';
import { Business } from '../businesses/business.entity';
import type { PriceUnit } from '../services/price-unit';

export type BookingStatus = 'upcoming' | 'completed' | 'cancelled';

export type BookingListItem = {
    id:number;
    startTime:string;
    endTime:string;
    status:BookingStatus;
    canReschedule:boolean;
    serviceId:number;
    serviceName:string;
    price:number;
    priceUnit:PriceUnit;
    imageUrl:string | null;
    businessId:number;
    businessName:string;
    businessCity:string | null;
    businessVerified:boolean;
    reviewed:boolean;
};

export type StatValue = { value: number; change: number | null };

export type OwnerStats = {
  days: number;
  upcomingBookings: number;
  totalBookings: StatValue;
  totalEarnings: StatValue;
  totalCustomers: StatValue;
  averageRating: { value: number | null; change: number | null };
};

export type OwnerChartPoint = {
        date:string;
        bookings:number;
        earnings:number;
        customers:number;
        prevBookings:number;
}

export type OwnerChart ={
    days:number;
    bucketDays:number;
    points:OwnerChartPoint[];
}

export type OwnerRecentBooking = {
  id: number;
  serviceName: string;
  imageUrl: string | null;
  customerName: string;
  status: BookingStatus;
  secondsAgo: number; 
};

export type OwnerTopService = {
  id: number;
  name: string;
  imageUrl: string | null;
  bookings: number;
};

export type OwnerBookingListItem={
    id:number;
    startTime:string;
    endTime:string;
    status:BookingStatus;
    canReschedule:boolean;
    serviceName:string;
    imageUrl:string | null;
    price:number;
    customerName:string;
    businessName:string;
    businessCity:string | null;
    cancellationReason: string | null;
}

const CHART_BUCKETS: Record<number, number> = { 7: 7, 30: 6, 90: 9 };

@Injectable()
export class BookingsService {

    constructor(
        @InjectRepository(Booking)
        private bookingRepo: Repository<Booking>,
        private servicesService: ServicesService,
        private availabilityService: AvailabilityService,
        private businessesService: BusinessesService
    ) {}

    async create(customerId:number,dto:CreateBookingDto){
        const {service,startTime,endTime}= await this.resolveSlot(dto.serviceId, dto.startTime);
        const booking = this.bookingRepo.create({
        customerId,
        businessId: service.businessId,
        serviceId: service.id,
        startTime,
        endTime,
        status: 'confirmed',
    });
    return this.saveSlot(booking);
    }

    // findForCustomer(customerId: number) {
    //      return this.bookingRepo.find({
    //         where: { customerId },
    //         order: { startTime: 'ASC' },
    //      });
    // }

    async findForCustomer(customerId: number): Promise<BookingListItem[]> {
        const rows = await this.bookingRepo
        .createQueryBuilder('bk')
        .innerJoin(Service, 's', 's.id = bk.serviceId')
        .innerJoin(Business, 'b', 'b.id = bk.businessId')
        .select('bk.id', 'id')
        .addSelect('bk.startTime', 'startTime')
        .addSelect('bk.endTime', 'endTime')
        .addSelect('bk.status', 'status')
        .addSelect('s.id', 'serviceId')
        .addSelect('s.name', 'serviceName')
        .addSelect('s.price', 'price')
        .addSelect('s.priceUnit', 'priceUnit')
        .addSelect('s.imageUrl', 'imageUrl')
        .addSelect('b.id', 'businessId')
        .addSelect('b.name', 'businessName')
        .addSelect('b.city', 'businessCity')
        .addSelect('b.isVerified', 'businessVerified')
        .addSelect('EXISTS (SELECT 1 FROM reviews r WHERE r.booking_id = bk.id)', 'reviewed')
        .where('bk.customerId = :customerId', { customerId })
        .orderBy('bk.startTime', 'DESC')
        .getRawMany<
            Omit<BookingListItem, 'price' | 'status' | 'canReschedule'> & {
                price: string;
                status: string;
            }
        >();

        const now = formatLocal(nowLocal());
        return rows.map((r) => ({
            ...r,
            price: Number(r.price),
            status:
                r.status === 'cancelled'
                    ? 'cancelled'
                    : r.endTime < now
                      ? 'completed'
                      : 'upcoming',
            canReschedule: r.status !== 'cancelled' && r.startTime >= now,
        }));
    }

    async findForBusiness(businessId: number,ownerId:number) {
        await this.businessesService.assertOwner(businessId,ownerId); 
        return this.bookingRepo.find({
            where: { businessId },
            order: { startTime: 'ASC' },
        });
    }

    async getOwnerStats(ownerId: number, days: number, businessId?: number): Promise<OwnerStats> {
    if (businessId) await this.businessesService.assertOwner(businessId, ownerId);
    const DAY_MS = 24 * 60 * 60 * 1000;

    // local wall-clock "now", same convention as the rest of this service
    const now = nowLocal();
    const todayStart = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
    );
    const periodEnd = todayStart + DAY_MS; // end of today
    const periodStart = periodEnd - days * DAY_MS;
    const prevStart = periodStart - days * DAY_MS;

    const params = [
        ownerId,
        formatLocal(new Date(periodStart)),
        formatLocal(new Date(periodEnd)),
        formatLocal(new Date(prevStart)),
        formatLocal(now),
    ];

    // FILTER (WHERE ...) lets one scan compute several conditional aggregates
    const [b] = await this.bookingRepo.query<
        {
            curBookings: string;
            prevBookings: string;
            curCustomers: string;
            prevCustomers: string;
            curEarnings: string;
            prevEarnings: string;
            upcoming: string;
        }[]
    >(
        `SELECT
            COUNT(*) FILTER (WHERE bk.start_time >= $2::timestamp AND bk.start_time < $3::timestamp) AS "curBookings",
            COUNT(*) FILTER (WHERE bk.start_time >= $4::timestamp AND bk.start_time < $2::timestamp) AS "prevBookings",
            COUNT(DISTINCT bk.customer_id) FILTER (WHERE bk.start_time >= $2::timestamp AND bk.start_time < $3::timestamp) AS "curCustomers",
            COUNT(DISTINCT bk.customer_id) FILTER (WHERE bk.start_time >= $4::timestamp AND bk.start_time < $2::timestamp) AS "prevCustomers",
            COALESCE(SUM(s.price) FILTER (WHERE bk.start_time >= $2::timestamp AND bk.start_time < $3::timestamp AND bk.end_time < $5::timestamp), 0) AS "curEarnings",
            COALESCE(SUM(s.price) FILTER (WHERE bk.start_time >= $4::timestamp AND bk.start_time < $2::timestamp AND bk.end_time < $5::timestamp), 0) AS "prevEarnings",
            COUNT(*) FILTER (WHERE bk.end_time >= $5::timestamp) AS "upcoming"
         FROM bookings bk
         JOIN businesses b ON b.id = bk.business_id
         JOIN services s ON s.id = bk.service_id
        WHERE b.owner_id = $1 AND bk.status <> 'cancelled'
           AND ($6::int IS NULL OR b.id = $6::int)`,
        [...params, businessId ?? null],
    );

    const [r] = await this.bookingRepo.query<
        { cur: string | null; prev: string | null }[]
    >(
        `SELECT
            AVG(r.rating) FILTER (WHERE r.created_at >= $2::timestamp AND r.created_at < $3::timestamp) AS "cur",
            AVG(r.rating) FILTER (WHERE r.created_at >= $4::timestamp AND r.created_at < $2::timestamp) AS "prev"
         FROM reviews r
         JOIN services s ON s.id = r.service_id
         JOIN businesses b ON b.id = s.business_id
                  WHERE b.owner_id = $1
           AND ($5::int IS NULL OR b.id = $5::int)`,
        [...params.slice(0, 4), businessId ?? null],
    );

    const pct = (cur: number, prev: number): number | null =>
        prev === 0 ? null : Math.round(((cur - prev) / prev) * 100);
    const round1 = (n: number) => Math.round(n * 10) / 10;

    const curRating = r.cur === null ? null : round1(Number(r.cur));
    const prevRating = r.prev === null ? null : round1(Number(r.prev));

    return {
        days,
        upcomingBookings: Number(b.upcoming),
        totalBookings: {
            value: Number(b.curBookings),
            change: pct(Number(b.curBookings), Number(b.prevBookings)),
        },
        totalEarnings: {
            value: Math.round(Number(b.curEarnings) * 100) / 100,
            change: pct(Number(b.curEarnings), Number(b.prevEarnings)),
        },
        totalCustomers: {
            value: Number(b.curCustomers),
            change: pct(Number(b.curCustomers), Number(b.prevCustomers)),
        },
        averageRating: {
            value: curRating,
            change:
                curRating !== null && prevRating !== null
                    ? round1(curRating - prevRating)
                    : null,
        },
    };
    }

    async getOwnerChart(ownerId: number, days: number, businessId?: number): Promise<OwnerChart> {
    if (businessId) await this.businessesService.assertOwner(businessId, ownerId);
    const DAY_MS = 24 * 60 * 60 * 1000;
    const buckets = CHART_BUCKETS[days];
    if (!buckets) throw new BadRequestException('Unsupported period');
    const bucketDays = days / buckets;

    const now = nowLocal();
    const todayStart = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
    );
    const periodEnd = todayStart + DAY_MS;
    const periodStart = periodEnd - days * DAY_MS;
    const prevStart = periodStart - days * DAY_MS;

    // generate_series gives one row per bucket, so empty buckets still appear (as 0)
    const rows = await this.bookingRepo.query<
        {
            i: number;
            bookings: string;
            earnings: string;
            customers: string;
            prevBookings: string;
        }[]
    >(
        `WITH buckets AS (
            SELECT generate_series(0, $6::int - 1) AS i
         ),
         cur AS (
            SELECT
                FLOOR(EXTRACT(EPOCH FROM (bk.start_time - $2::timestamp)) / ($7::int * 86400))::int AS i,
                COUNT(*) AS bookings,
                COALESCE(SUM(s.price) FILTER (WHERE bk.end_time < $5::timestamp), 0) AS earnings,
                COUNT(DISTINCT bk.customer_id) AS customers
            FROM bookings bk
            JOIN businesses b ON b.id = bk.business_id
            JOIN services s ON s.id = bk.service_id
            WHERE b.owner_id = $1
            AND ($8::int IS NULL OR b.id = $8::int)
              AND bk.status <> 'cancelled'
              AND bk.start_time >= $2::timestamp
              AND bk.start_time < $3::timestamp
            GROUP BY 1
         ),
         prev AS (
            SELECT
                FLOOR(EXTRACT(EPOCH FROM (bk.start_time - $4::timestamp)) / ($7::int * 86400))::int AS i,
                COUNT(*) AS bookings
            FROM bookings bk
            JOIN businesses b ON b.id = bk.business_id
            WHERE b.owner_id = $1
            AND ($8::int IS NULL OR b.id = $8::int)
              AND bk.status <> 'cancelled'
              AND bk.start_time >= $4::timestamp
              AND bk.start_time < $2::timestamp
            GROUP BY 1
         )
         SELECT
            buckets.i AS "i",
            COALESCE(cur.bookings, 0) AS "bookings",
            COALESCE(cur.earnings, 0) AS "earnings",
            COALESCE(cur.customers, 0) AS "customers",
            COALESCE(prev.bookings, 0) AS "prevBookings"
         FROM buckets
         LEFT JOIN cur ON cur.i = buckets.i
         LEFT JOIN prev ON prev.i = buckets.i
         ORDER BY buckets.i`,
        [
            ownerId,
            formatLocal(new Date(periodStart)),
            formatLocal(new Date(periodEnd)),
            formatLocal(new Date(prevStart)),
            formatLocal(now),
            buckets,
            bucketDays,
            businessId ?? null,
        ],
    );

    return {
        days,
        bucketDays,
        points: rows.map((r) => ({
            date: formatLocal(
                new Date(periodStart + r.i * bucketDays * DAY_MS),
            ).slice(0, 10),
            bookings: Number(r.bookings),
            earnings: Math.round(Number(r.earnings) * 100) / 100,
            customers: Number(r.customers),
            prevBookings: Number(r.prevBookings),
        })),
    };
    }

    async getOwnerRecent(ownerId: number): Promise<OwnerRecentBooking[]> {
    const rows = await this.bookingRepo.query<
        {
            id: number;
            serviceName: string;
            imageUrl: string | null;
            customerName: string;
            status: string;
            endTime: string;
            secondsAgo: number;
        }[]
    >(
        `SELECT
            bk.id AS "id",
            s.name AS "serviceName",
            s.image_url AS "imageUrl",
            u.name AS "customerName",
            bk.status AS "status",
            bk.end_time AS "endTime",
            GREATEST(0, EXTRACT(EPOCH FROM (NOW() - bk.created_at)))::int AS "secondsAgo"
         FROM bookings bk
         JOIN businesses b ON b.id = bk.business_id
         JOIN services s ON s.id = bk.service_id
         JOIN users u ON u.id = bk.customer_id
         WHERE b.owner_id = $1
         ORDER BY bk.created_at DESC, bk.id DESC
         LIMIT 4`,
        [ownerId],
    );

    // same status rule as findForCustomer
    const now = formatLocal(nowLocal());
    return rows.map((r) => ({
        id: r.id,
        serviceName: r.serviceName,
        imageUrl: r.imageUrl,
        customerName: r.customerName,
        secondsAgo: Number(r.secondsAgo),
        status:
            r.status === 'cancelled'
                ? 'cancelled'
                : r.endTime < now
                  ? 'completed'
                  : 'upcoming',
    }));
    }

    async getOwnerTopServices(ownerId: number, days: number): Promise<OwnerTopService[]> {
    const DAY_MS = 24 * 60 * 60 * 1000;

    // same period window as getOwnerStats
    const now = nowLocal();
    const todayStart = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
    );
    const periodEnd = todayStart + DAY_MS;
    const periodStart = periodEnd - days * DAY_MS;

    const rows = await this.bookingRepo.query<
        { id: number; name: string; imageUrl: string | null; bookings: string }[]
    >(
        `SELECT
            s.id AS "id",
            s.name AS "name",
            s.image_url AS "imageUrl",
            COUNT(bk.id) AS "bookings"
         FROM bookings bk
         JOIN businesses b ON b.id = bk.business_id
         JOIN services s ON s.id = bk.service_id
         WHERE b.owner_id = $1
           AND bk.status <> 'cancelled'
           AND bk.start_time >= $2::timestamp
           AND bk.start_time < $3::timestamp
         GROUP BY s.id, s.name, s.image_url
         ORDER BY COUNT(bk.id) DESC, s.name ASC
         LIMIT 3`,
        [
            ownerId,
            formatLocal(new Date(periodStart)),
            formatLocal(new Date(periodEnd)),
        ],
    );

    return rows.map((r) => ({
        id: r.id,
        name: r.name,
        imageUrl: r.imageUrl,
        bookings: Number(r.bookings),
    }));
    }

    async cancel(bookingId: number, user: {sub:number, role:string},reason?:string) {

        const booking = await this.bookingRepo.findOne({where:{id:bookingId}});
        if(!booking) throw new NotFoundException("Booking not found");

        if(user.role === 'customer'){
            if(booking.customerId !== user.sub) throw new ForbiddenException("Not your booking");
        }
        else
        {
            await this.businessesService.assertOwner(booking.businessId,user.sub);   
        }

        if(booking.status === 'cancelled') throw new ConflictException("Booking is already cancelled");
        if(booking.endTime < formatLocal(nowLocal())){
            throw new BadRequestException("Past bookings can't be cancelled");
        }
        booking.status = 'cancelled';
        booking.cancellationReason = reason?.trim() ||  null;
        return this.bookingRepo.save(booking);

    }

    async reschedule(bookingId:number,user:{ sub: number; role: string },requested:string){
        const booking = await this.findReschedulable(bookingId, user);
        const { startTime, endTime } = await this.resolveSlot(booking.serviceId, requested);
        booking.startTime = startTime;
        booking.endTime = endTime;
        return this.saveSlot(booking);
    }

    async getRescheduleSlots(bookingId: number, user: { sub: number; role: string }, date: string) {
    const booking = await this.findReschedulable(bookingId, user);
    return this.getFreeSlots(booking.serviceId, date, booking.id);
    }


    async getFreeSlots(serviceId: number, date: string, excludeBookingId?: number) {

        if (!date) throw new BadRequestException('date is required (YYYY-MM-DD)');
        const service = await this.servicesService.findById(serviceId);
        if (!service || service.status !== 'active') throw new NotFoundException("Service not found");

        const day = parseLocal(`${date} 00:00`);
        if(!day) throw new BadRequestException("Invalid date");

        const hours = await this.availabilityService.findByDay(service.businessId,day.getUTCDay());
        if(!hours) return [];

        const toMin = (t:string)=> Number(t.slice(0,2)) * 60 + Number(t.slice(3,5));
        
        const hm = (m:number)=> 
            `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

        const open = toMin(hours.startTime);
        const close = toMin(hours.endTime);
        const step = service.durationMinutes;

        const booked = await this.bookingRepo.find({
            where: {
                businessId: service.businessId,
                startTime: Between(`${date} 00:00:00`, `${date} 23:59:59`),
                status: Not('cancelled'),
                ...(excludeBookingId !== undefined && { id: Not(excludeBookingId) }),
            },
        });

        const busy = booked.map((b) => ({
             start: toMin(b.startTime.slice(11)),
            end: toMin(b.endTime.slice(11)),
            }));
            
        const now = nowLocal().getTime();
        const slots:{start:string, end:string} []=[];

        for (let m = open; m + step <= close; m += step) {
            const isPast = day.getTime() + m * 60_000 < now;
            const clash = busy.some((b) => m < b.end && m + step > b.start);
            if (!clash && !isPast) slots.push({ start: hm(m), end: hm(m + step) });
        }
        return slots;
    }

    async findForOwner(ownerId:number):Promise<OwnerBookingListItem[]>{
        const rows = await this.bookingRepo.query<
        (Omit<OwnerBookingListItem, 'price' | 'status' | 'canReschedule'> & { price: string; status: string })[]
    >(
        `SELECT
            bk.id AS "id",
            to_char(bk.start_time, 'YYYY-MM-DD HH24:MI:SS') AS "startTime",
            to_char(bk.end_time, 'YYYY-MM-DD HH24:MI:SS') AS "endTime",
            bk.status AS "status",
            bk.cancellation_reason AS "cancellationReason",
            s.name AS "serviceName",
            s.image_url AS "imageUrl",
            s.price AS "price",
            u.name AS "customerName",
            b.name AS "businessName",
            b.city AS "businessCity"
         FROM bookings bk
         JOIN businesses b ON b.id = bk.business_id
         JOIN services s ON s.id = bk.service_id
         JOIN users u ON u.id = bk.customer_id
         WHERE b.owner_id = $1
         ORDER BY bk.start_time DESC`,
        [ownerId],
    );

     const now = formatLocal(nowLocal());
    return rows.map((r) => ({
        ...r,
        price: Number(r.price),
        status: r.status === 'cancelled' ? 'cancelled' : r.endTime < now ? 'completed' : 'upcoming',
        canReschedule: r.status !== 'cancelled' && r.startTime >= now,
    }));
    }

    private async resolveSlot(serviceId:number,requested:string){
        const service = await this.servicesService.findById(serviceId);
        if (!service || service.status !== 'active') throw new NotFoundException('Service not found');

        const start = parseLocal(requested);
        if (!start) throw new BadRequestException('Invalid date or time');
        if (start.getTime() < nowLocal().getTime()) {
        throw new BadRequestException('Cannot book a time in the past');
        }
        const end = new Date(start.getTime() + service.durationMinutes * 60_000);
        const hours = await this.availabilityService.findByDay(service.businessId, start.getUTCDay());
        if (!hours) throw new BadRequestException('Business is closed that day');

        const startTime = formatLocal(start);
        const endTime = formatLocal(end);
        const startHM = startTime.slice(11, 16);
        const endHM = endTime.slice(11, 16);
        const sameDay = startTime.slice(0, 10) === endTime.slice(0, 10);
        if (!sameDay || startHM < hours.startTime.slice(0, 5) || endHM > hours.endTime.slice(0, 5)) {
            throw new BadRequestException('Slot is outside working hours');
        }

        const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
        if ((toMin(startHM) - toMin(hours.startTime)) % service.durationMinutes !== 0) {
            throw new BadRequestException('Start time must match an available slot');
        }

        return { service, startTime, endTime };

    }

    private async saveSlot(booking: Booking) {
    try {
        return await this.bookingRepo.save(booking);
    } catch (err) {
        const code = (err as { driverError?: { code?: string } }).driverError?.code;
        if (code === '23P01') throw new ConflictException('The slot is already booked');
        throw err;
    }
    }

    private async findReschedulable(bookingId:number,user:{sub:number;role:string}){
        const booking = await this.bookingRepo.findOne({where: { id: bookingId }});
        if(!booking) throw new NotFoundException("Booking not found");

        if(user.role === 'customer'){
            if (booking.customerId !== user.sub) throw new ForbiddenException('Not your booking');
        }
        else{
            await this.businessesService.assertOwner(booking.businessId, user.sub);
        }

        if (booking.status === 'cancelled') throw new ConflictException('Booking is cancelled');
        if (booking.startTime < formatLocal(nowLocal())) {
        throw new BadRequestException("Bookings that have started can't be rescheduled");
        }
        return booking;
    }

}

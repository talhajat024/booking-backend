import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { PriceUnit } from '../services/price-unit';

@Entity('bookings')
export class Booking{
    
    @PrimaryGeneratedColumn()
    id:number;

    @Column({name:'customer_id'})
    customerId:number;

    @Column({name:'business_id'})
    businessId:number;

    @Column({name:'service_id'})
    serviceId:number;

    @Column({ type: 'varchar', name: 'start_time' })
    startTime: string;
    
    @Column({ type: 'varchar', name: 'end_time' })
    endTime: string;

    @Column()
    status:string;

    @Column({ type: 'varchar', length: 500, name: 'cancellation_reason', nullable: true })
    cancellationReason: string | null;

    // Postgres returns NUMERIC as a string, so convert it back
    @Column({
        type: 'numeric',
        precision: 10,
        scale: 2,
        transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
    })
    price: number;

    @Column({ type: 'varchar', length: 20, name: 'price_unit' })
    priceUnit: PriceUnit;

    @CreateDateColumn({name:'created_at'})
    createdAt:Date;

}
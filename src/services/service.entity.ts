import {Column,CreateDateColumn,Entity,PrimaryGeneratedColumn} from 'typeorm';
import type { PriceUnit } from './price-unit';
import type { ServiceStatus } from './service-status';

@Entity('services')
export class Service {
    
    @PrimaryGeneratedColumn()
    id:number;

    @Column({name:'business_id'})
    businessId:number;

    @Column()
    name:string;

    @Column({ type: 'text', nullable: true })
    description: string | null;

    @Column({name:'duration_minutes'})
    durationMinutes:number;

    @Column({
        type:'numeric',
        precision:10,
        scale:2,
        transformer:{ to:(v:number)=> v,from:(v:string)=> parseFloat(v) },
    })
    price:number;

    @Column({ name: 'price_unit', type: 'varchar', length: 20, default: 'session' })
    priceUnit: PriceUnit;
    
    @Column({ name: 'is_featured', default: false })
    isFeatured: boolean;

    @Column({ name: 'image_url', type: 'varchar', length: 500, nullable: true })
    imageUrl: string | null;
    
    @Column({ name: 'image_public_id', type: 'varchar', length: 255, nullable: true })
    imagePublicId: string | null;

    @Column({ type: 'varchar', length: 20, default: 'active' })
    status: ServiceStatus;

    @CreateDateColumn({name:'created_at'})
    createdAt:Date;
}
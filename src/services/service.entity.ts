import {Column,CreateDateColumn,Entity,PrimaryGeneratedColumn} from 'typeorm';
import type { PriceUnit } from './price-unit';

@Entity('services')
export class Service {
    
    @PrimaryGeneratedColumn()
    id:number;

    @Column({name:'business_id'})
    businessId:number;

    @Column()
    name:string;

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

    @CreateDateColumn({name:'created_at'})
    createdAt:Date;
}
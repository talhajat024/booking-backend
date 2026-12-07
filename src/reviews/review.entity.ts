import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('reviews')
export class Review {
    @PrimaryGeneratedColumn()
    id:number;

    @Column({name:'booking_id',unique:true})
    bookingId:number;

    @Column({name:'customer_id'})
    customerId:number;

    @Column({name:'service_id'})
    serviceId:number;

    @Column({type:'smallint'})
    rating:number;

    @Column({type:'text',nullable:true})
    comment:string | null;

    @CreateDateColumn({name:'created_at'})
    createdAt:Date;

}
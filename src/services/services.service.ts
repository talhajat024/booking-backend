import { Injectable,NotFoundException,ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {BusinessesService} from '../businesses/businesses.service';
import {CreateServiceDto} from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { Service } from './service.entity';
import { Business } from '../businesses/business.entity';
import type { BusinessCategory } from '../businesses/business-category';
import type { PriceUnit } from './price-unit';


export type ServiceListItem={
    id:number;
    name:string;
    durationMinutes:number;
    price:number;
    priceUnit: PriceUnit;
    isFeatured:boolean;
    businessId:number;
    businessName:string;
    businessCategory: BusinessCategory;
    businessCity: string | null;
    businessVerified: boolean;
}

@Injectable()
export class ServicesService {
    constructor(@InjectRepository(Service) private services:Repository<Service>,private businessesService:BusinessesService) {}

    async create(businessId:number,ownerId:number,dto:CreateServiceDto){
        await this.businessesService.assertOwner(businessId,ownerId);
        return this.services.save(this.services.create({...dto,businessId}));
    }

    findByBusiness(businessId:number){
        return this.services.find({where:{businessId}});
    }

    findById(id: number) {
    return this.services.findOneBy({ id });
    }
    
    async update(id:number,ownerId:number, dto:UpdateServiceDto){
        const service = await this.findById(id);
        if(!service) throw new NotFoundException('Service not found');
        await this.businessesService.assertOwner(service.businessId,ownerId);
        Object.assign(service,dto);
        return this.services.save(service);
    }

    async remove(id:number,ownerId:number){
        const service = await this.findById(id);
        if(!service) throw new NotFoundException('Service Not Found');
        await this.businessesService.assertOwner(service.businessId,ownerId);

        try{
             await this.services.delete(id);
        }
        catch(err){
            console.log("error in removing service is:",err);
           const code = (err as { driverError?: { code?: string } }).driverError?.code;
           if(code === '23503'){
            throw new ConflictException("This service has bookings and can't be deleted.");
           }
           throw err;
        }
        return {message:'Service deleted'};
    }

    // search 
    async search(q?: string,category?: BusinessCategory): Promise<ServiceListItem[]> {
    const qb = this.services
        .createQueryBuilder('s')
        .innerJoin(Business, 'b', 'b.id = s.businessId')
        .select('s.id', 'id')
        .addSelect('s.name', 'name')
        .addSelect('s.durationMinutes', 'durationMinutes')
        .addSelect('s.price', 'price')
        .addSelect('s.businessId', 'businessId')
        .addSelect('b.name', 'businessName')
        .addSelect('b.category', 'businessCategory')
        .addSelect('s.priceUnit', 'priceUnit')
        .addSelect('s.isFeatured', 'isFeatured')
        .addSelect('b.city', 'businessCity')
        .addSelect('b.isVerified', 'businessVerified')
        .orderBy('s.name', 'ASC');

    const term = q?.trim();
    if (term) {
        qb.andWhere('(s.name ILIKE :t OR b.name ILIKE :t)', { t: `%${term}%` });
    }
    if (category) {
        qb.andWhere('b.category = :category', { category });
    }

    const rows = await qb.getRawMany<Omit<ServiceListItem, 'price'> & { price: string }>();
    return rows.map((r) => ({ ...r, price: Number(r.price) }));
    }

}

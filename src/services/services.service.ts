import { Injectable,NotFoundException,ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {BusinessesService} from '../businesses/businesses.service';
import {CreateServiceDto} from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import {SearchServicesDto} from './dto/search-services.dto';
import { Service } from './service.entity';
import { Business } from '../businesses/business.entity';
import type { BusinessCategory } from '../businesses/business-category';
import type { PriceUnit } from './price-unit';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { AiService } from '../ai/ai.service';
import { DraftDescriptionDto } from './dto/draft-description.dto';
import { DESCRIPTION_PROMPT, buildDescriptionInput } from './description-prompt';
import { SmartSearchDto } from './dto/smart-search.dto';
import { SEARCH_PROMPT, buildSearchSchema, parseSearchFilters } from './search-prompt';
import { AssistantDto } from './dto/assistant.dto';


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
    avgRating: number | null;
    reviewCount: number;
    imageUrl: string | null;
    businessDescription?: string | null;
}

export type ServicePage={
    items:ServiceListItem[];
    total:number;
    page:number;
    limit:number;
}

const AVG_RATING = '(SELECT AVG(r.rating) FROM reviews r WHERE r.service_id = s.id)';
const REVIEW_COUNT = '(SELECT COUNT(*) FROM reviews r WHERE r.service_id = s.id)';

@Injectable()
export class ServicesService {
    constructor(@InjectRepository(Service) private services:Repository<Service>,private businessesService:BusinessesService,private cloudinary: CloudinaryService,private aiService: AiService,) {}

    async create(businessId:number,ownerId:number,dto:CreateServiceDto){
        await this.businessesService.assertOwner(businessId,ownerId);
        return this.services.save(this.services.create({...dto,businessId}));
    }

    // findByBusiness(businessId:number){
    //     return this.services.find({where:{businessId}});
    // }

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
        if (service.imagePublicId) {
            await this.cloudinary.deleteImage(service.imagePublicId).catch((e) =>
                console.error('Failed to delete image', e),
            );
        }
        return {message:'Service deleted'};
    }

    // search 
    async search(filters: SearchServicesDto): Promise<ServicePage> {
    
    const { q, category,city, minPrice, maxPrice, minRating, sort = 'popular', page = 1, limit = 12 } = filters;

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
        .addSelect(AVG_RATING, 'avgRating')
        .addSelect(REVIEW_COUNT, 'reviewCount')
        .addSelect('s.imageUrl', 'imageUrl');
        qb.andWhere("s.status = 'active'");
        

    const term = q?.trim();
     if (term) {
        qb.andWhere('(s.name ILIKE :t OR b.name ILIKE :t)', { t: `%${term}%` });
    }
    if (category) {
        qb.andWhere('b.category = :category', { category });
    }
    if (city) {
    qb.andWhere('b.city = :city', { city });
    }
    if (minPrice !== undefined) {
        qb.andWhere('s.price >= :minPrice', { minPrice });
    }
    if (maxPrice !== undefined) {
        qb.andWhere('s.price <= :maxPrice', { maxPrice });
    }
    if (minRating !== undefined) {
        qb.andWhere(`${AVG_RATING} >= :minRating`, { minRating });
    }

    const total = await qb.getCount();


    switch (sort) {
        case 'rating':
            qb.orderBy(AVG_RATING, 'DESC', 'NULLS LAST').addOrderBy(REVIEW_COUNT, 'DESC');
            break;
        case 'price_asc':
            qb.orderBy('s.price', 'ASC');
            break;
        case 'price_desc':
            qb.orderBy('s.price', 'DESC');
            break;
        case 'newest':
            qb.orderBy('s.createdAt', 'DESC');
            break;
        default: // popular = most reviews first
            qb.orderBy(REVIEW_COUNT, 'DESC').addOrderBy('s.name', 'ASC');
    }
    qb.addOrderBy('s.id', 'ASC'); 
    qb.offset((page - 1) * limit).limit(limit);

    const rows = await qb.getRawMany<
        Omit<ServiceListItem, 'price' | 'avgRating' | 'reviewCount'> & {
            price: string;
            avgRating: string | null;
            reviewCount: string;
        }
    >();

    return {
    items: rows.map((r) => ({
        ...r,
        price: Number(r.price),
        avgRating: r.avgRating === null ? null : Math.round(Number(r.avgRating) * 10) / 10,
        reviewCount: Number(r.reviewCount),
    })),
    total,
    page,
    limit,
    };
    }

    async listCities(): Promise<string[]> {
    const rows = await this.services
        .createQueryBuilder('s')
        .innerJoin(Business, 'b', 'b.id = s.businessId')
        .select('DISTINCT b.city', 'city')
        .where('b.city IS NOT NULL')
        .andWhere("s.status = 'active'")
        .orderBy('b.city', 'ASC')
        .getRawMany<{ city: string }>();
        return rows.map((r) => r.city);
    }

    async findDetail(id:number):Promise<ServiceListItem>{

        const row = await this.services
        .createQueryBuilder('s')
        .innerJoin(Business,'b','b.id = s.businessId')
        .select('s.id','id')
        .addSelect('s.name', 'name')
        .addSelect('s.durationMinutes', 'durationMinutes')
        .addSelect('s.price', 'price')
        .addSelect('s.priceUnit', 'priceUnit')
        .addSelect('s.isFeatured', 'isFeatured')
        .addSelect('s.businessId', 'businessId')
        .addSelect('b.name', 'businessName')
        .addSelect('b.category', 'businessCategory')
        .addSelect('b.city', 'businessCity')
        .addSelect('b.isVerified', 'businessVerified')
        .addSelect('b.description', 'businessDescription')
        .addSelect(AVG_RATING, 'avgRating')
        .addSelect(REVIEW_COUNT, 'reviewCount')
        .addSelect('s.imageUrl', 'imageUrl')
        .where('s.id = :id',{id})
        .andWhere("s.status = 'active'")
        .getRawOne<Omit<ServiceListItem, 'price' | 'avgRating' | 'reviewCount'> & {
                    price: string;
                    avgRating: string | null;
                    reviewCount: string;
                }>();
        if(!row) throw new NotFoundException('Service not found');
         return {
            ...row,
            price: Number(row.price),
            avgRating: row.avgRating === null ? null : Math.round(Number(row.avgRating) * 10) / 10,
            reviewCount: Number(row.reviewCount),
        };
    }

    async setImage(id:number,ownerId:number,file:Express.Multer.File){

        const service = await this.findById(id);
        if(!service) throw new NotFoundException('Service not found');
        await this.businessesService.assertOwner(service.businessId,ownerId);

        const uploaded = await this.cloudinary.uploadImage(file);
        const oldPublicId = service.imagePublicId;

        service.imageUrl = uploaded.url;
        service.imagePublicId = uploaded.publicId;

        let saved:Service;
        try{
            saved = await this.services.save(service);
        }
        catch(err){
            await this.cloudinary.deleteImage(uploaded.publicId).catch(()=> undefined);
            throw err;
        }

        if(oldPublicId){
            await this.cloudinary.deleteImage(oldPublicId).catch((e)=> 
            console.log('Failed to delete old image',e),
        );
        }
        return saved;
    }

    findByBusiness(businessId:number){
        return this.services.find({where:{businessId, status:'active'}});
    }

    async findForOwner(businessId:number,ownerId:number){
        await this.businessesService.assertOwner(businessId,ownerId);
        return this.services.find({where:{businessId}, order:{id:'ASC'}});
    }

    async draftDescription(businessId:number,ownerId:number,dto:DraftDescriptionDto)
    {
        const business = await this.businessesService.assertOwner(businessId,ownerId);
        const input = buildDescriptionInput({
            serviceName:dto.name,
            businessName:business.name,
            category:business.category,
        });
        const text = await this.aiService.generateText(DESCRIPTION_PROMPT,input);
        return {description:text.slice(0,1000)};
    }

    async smartSearch(dto: SmartSearchDto) {
        const cities = await this.listCities();
        const raw = await this.aiService.generateJson(SEARCH_PROMPT, dto.text, buildSearchSchema(cities));
        return parseSearchFilters(raw, cities);
    }

        async assist(dto: AssistantDto): Promise<{ reply: string; services: ServiceListItem[] }> {
        const cities = await this.listCities();
        const found = new Map<number, ServiceListItem>(); // no duplicates if the AI searches twice
        const input = JSON.stringify({ history: dto.history ?? [], question: dto.text });
        const reply = await this.aiService.askWithTool(
            `You help customers find services. Always use find_services before naming any.
            Mention only services it returns, with their prices. If there are none, say so.
            Reply in under 60 words, as plain text.The input is JSON. Answer "question", using "history" only to understand what it refers to.`,
            input,
            {
                type: 'function',
                name: 'find_services',
                description: 'Search the services on this marketplace.',
                parameters: buildSearchSchema(cities),
            },
            async (args) => {
                const page = await this.search({ ...parseSearchFilters(args, cities), limit: 5 });
                page.items.forEach((s) => found.set(s.id, s));
                return page.items.map(({ name, price, priceUnit, businessName, businessCity, avgRating }) =>
                    ({ name, price, priceUnit, businessName, businessCity, avgRating }));
            },
        );
        return { reply, services: [...found.values()] };
    }
}

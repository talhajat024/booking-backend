import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business } from './business.entity';
import { CreateBusinessDto } from './dto/create-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { NotFoundException, ForbiddenException } from '@nestjs/common';

@Injectable()
export class BusinessesService {
  constructor(@InjectRepository(Business) private businesses: Repository<Business>) {}
  
  create(ownerId:number,dto:CreateBusinessDto){
    const business = this.businesses.create({...dto,ownerId});
    return this.businesses.save(business);
  }
  findMine(ownerId:number){
    return this.businesses.find({where:{ownerId}});
  }
  
  async assertOwner(businessId: number, ownerId: number) {
  const business = await this.businesses.findOneBy({ id: businessId });
  if (!business) throw new NotFoundException('Business not found');
  if (business.ownerId !== ownerId) throw new ForbiddenException('Not your business');
  return business;
}

    async update(businessId:number,ownerId:number,dto:UpdateBusinessDto){
      const business = await this.assertOwner(businessId,ownerId);
      console.log("mutated object is:",business," and mutating object is:",dto);
      Object.assign(business,dto);
      console.log(business);
      return this.businesses.save(business);
    }
}

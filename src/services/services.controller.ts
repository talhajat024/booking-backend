import { Controller,Body,Delete,Get,Param,ParseIntPipe,Patch,Post,Req,UseGuards,Query } from '@nestjs/common';
import {AuthGuard} from '../auth/auth.guard';
import type {AuthRequest} from '../auth/auth.guard';
import {Roles} from '../auth/roles.decorator';
import {RolesGuard} from '../auth/roles.guard';
import {CreateServiceDto} from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import {ServicesService} from './services.service';
import { SearchServicesDto } from './dto/search-services.dto';

@Controller()
export class ServicesController {
    constructor(private servicesService:ServicesService){}

    @Post('businesses/:businessId/services')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    create(@Param('businessId',ParseIntPipe) businessId: number, @Req() req: AuthRequest, @Body() dto:CreateServiceDto){
        return this.servicesService.create(businessId,req.user.sub,dto);
    }

    @Get('businesses/:businessId/services')
    findAll(@Param('businessId',ParseIntPipe) businessId: number){
        return this.servicesService.findByBusiness(businessId);
    }

    @Patch('/services/:id')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    update(@Param('id',ParseIntPipe) id:number,@Req() req:AuthRequest,@Body() dto:UpdateServiceDto){
        return this.servicesService.update(id,req.user.sub,dto);
    }

    @Delete('/services/:id')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    remove(@Param('id', ParseIntPipe) id: number, @Req() req: AuthRequest){
        return this.servicesService.remove(id,req.user.sub);
    }

    @Get('services')
    search(@Query() query: SearchServicesDto){
        return this.servicesService.search(query.q,query.category);
    }
    
}

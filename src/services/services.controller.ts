import { Controller,Body,Delete,Get,Param,ParseIntPipe,Patch,Post,Req,UseGuards,Query,BadRequestException, UploadedFile, UseInterceptors,HttpCode  } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {AuthGuard} from '../auth/auth.guard';
import type {AuthRequest} from '../auth/auth.guard';
import {Roles} from '../auth/roles.decorator';
import {RolesGuard} from '../auth/roles.guard';
import {CreateServiceDto} from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import {ServicesService} from './services.service';
import { SearchServicesDto } from './dto/search-services.dto';
import { DraftDescriptionDto } from './dto/draft-description.dto';
import { SmartSearchDto } from './dto/smart-search.dto';
import { AssistantDto } from './dto/assistant.dto';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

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
        return this.servicesService.search(query);
    }

    @Get('services/cities')
    cities() {
        return this.servicesService.listCities();
    }

    @Get('services/:id')
    detail(@Param('id', ParseIntPipe) id: number) {
        return this.servicesService.findDetail(id);
    }

    @Post('services/:id/image')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    @UseInterceptors(
        FileInterceptor('file', {
        limits: { fileSize: MAX_IMAGE_BYTES },
        fileFilter: (_req, file, cb) => {
            if (!IMAGE_TYPES.includes(file.mimetype)) {
                return cb(new BadRequestException('Only JPG, PNG or WebP images are allowed'), false);
            }
            cb(null, true);
        },
    }),
    )
    uploadImage( @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
    @UploadedFile() file: Express.Multer.File | undefined,){
        if(!file) throw new BadRequestException('An image file is required (field name:file)');
        return this.servicesService.setImage(id,req.user.sub,file);
    }

    @Get('businesses/:businessId/services/manage')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    findForOwner(@Param('businessId',ParseIntPipe) businessId: number, @Req() req: AuthRequest){
        return this.servicesService.findForOwner(businessId,req.user.sub);
    }

    @Post('businesses/:businessId/services/description-draft')
    @HttpCode(200)
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('owner')
    draftDescription(@Param('businessId',ParseIntPipe) businessId: number, @Req() req: AuthRequest, @Body() dto: DraftDescriptionDto){
        return this.servicesService.draftDescription(businessId,req.user.sub,dto);
    }


    @Post('services/search-filters')
    @HttpCode(200)
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('customer')
    smartSearch(@Body() dto: SmartSearchDto) {
        return this.servicesService.smartSearch(dto);
    }

    @Post('services/assistant')
    @HttpCode(200)
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('customer')
    assist(@Body() dto: AssistantDto) {
        return this.servicesService.assist(dto);
    }

}

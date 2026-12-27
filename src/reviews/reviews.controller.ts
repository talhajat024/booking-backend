import { Body,Controller,Get,Param,ParseIntPipe,Post,Req,UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import type { AuthRequest } from "../auth/auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { ReviewsService } from "./reviews.service";
import { CreateReviewDto } from "./dto/create-review.dto";

@Controller()
export class ReviewsController{
    constructor(private reviewsService:ReviewsService){}

    @Post('reviews')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('customer')
    create(@Req() req:AuthRequest, @Body() dto:CreateReviewDto){
        return this.reviewsService.create(req.user.sub,dto);
    }

    @Get('services/:serviceId/reviews')
    findByService(@Param('serviceId',ParseIntPipe) serviceId:number){
        return this.reviewsService.findByService(serviceId);
    }
    
    @Get('services/:serviceId/reviews/summary')
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('customer')
    summary(@Param('serviceId',ParseIntPipe) serviceId:number){
        return this.reviewsService.summarise(serviceId);
    }
}
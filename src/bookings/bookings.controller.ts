import { Controller,Body,Post,Req,UseGuards,Get,Param,ParseIntPipe,Patch,Query } from '@nestjs/common';
import {AuthGuard} from "../auth/auth.guard";
import { RolesGuard } from '../auth/roles.guard';
import {Roles} from '../auth/roles.decorator';
import type {AuthRequest} from "../auth/auth.guard";
import {BookingsService} from "./bookings.service";
import {CreateBookingDto} from "./dto/create-booking.dto";
import { CancelBookingDto } from './dto/cancel-booking.dto';
import { OwnerStatsDto } from './dto/owner-stats.dto';
import { RescheduleBookingDto } from './dto/reschedule-booking.dto';

@Controller('bookings')
export class BookingsController {
    constructor(private bookingsService:BookingsService) {}

    @Post()
    @UseGuards(AuthGuard,RolesGuard)
    @Roles('customer')
    create(@Req() req:AuthRequest,@Body() dto:CreateBookingDto){
        return this.bookingsService.create(req.user.sub,dto);
    }

    @Get('mine')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('customer')
    mine(@Req() req: AuthRequest) {
      return this.bookingsService.findForCustomer(req.user.sub);
    }

    @Get('business/:businessId')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner') 
    forBusiness(
      @Req() req: AuthRequest,
      @Param('businessId', ParseIntPipe) businessId: number,
    ) {
      return this.bookingsService.findForBusiness(businessId, req.user.sub);
    }

    @Get('owner/stats')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    ownerStats(@Req() req: AuthRequest, @Query() query: OwnerStatsDto) {
        return this.bookingsService.getOwnerStats(req.user.sub, query.days ?? 30, query.businessId);
    }

    @Get('owner/chart')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    ownerChart(@Req() req: AuthRequest, @Query() query: OwnerStatsDto) {
            return this.bookingsService.getOwnerChart(req.user.sub, query.days ?? 30, query.businessId);
    }

    @Get('owner/recent')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    ownerRecent(@Req() req: AuthRequest) {
      return this.bookingsService.getOwnerRecent(req.user.sub);
    }

    @Get('owner/top-services')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    ownerTopServices(@Req() req: AuthRequest, @Query() query: OwnerStatsDto) {
      return this.bookingsService.getOwnerTopServices(req.user.sub, query.days ?? 30);
    }

    @Patch(':id/cancel')
    @UseGuards(AuthGuard)
    cancel(
      @Req() req: AuthRequest,
      @Param('id', ParseIntPipe) id: number,
      @Body() dto:CancelBookingDto
    ) {
      return this.bookingsService.cancel(id, req.user,dto.reason);
    }

    @Get('slots')
    slots(@Query('serviceId', ParseIntPipe) serviceId: number,@Query('date') date: string) {
      return this.bookingsService.getFreeSlots(serviceId, date);
    }

    @Get('owner/list')
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    ownerList(@Req() req: AuthRequest) {
        return this.bookingsService.findForOwner(req.user.sub);
    }

    @Patch(':id/reschedule')
    @UseGuards(AuthGuard)
    reschedule(
      @Req() req: AuthRequest,
      @Param('id', ParseIntPipe) id: number,
      @Body() dto: RescheduleBookingDto,
    ) {
      return this.bookingsService.reschedule(id, req.user, dto.startTime);
    }

    @Get(':id/reschedule-slots')
    @UseGuards(AuthGuard)
    rescheduleSlots(
      @Req() req: AuthRequest,
      @Param('id', ParseIntPipe) id: number,
      @Query('date') date: string,
    ) {
      return this.bookingsService.getRescheduleSlots(id, req.user, date);
    }
    
}

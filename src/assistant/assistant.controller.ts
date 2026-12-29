import { Body, Controller, HttpCode, Post, UseGuards,Req } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AssistantDto } from '../services/dto/assistant.dto';
import { AssistantService } from './assistant.service';
import type { AuthRequest } from '../auth/auth.guard';
import { OwnerAssistantDto } from './dto/owner-assistant.dto';

@Controller()
export class AssistantController {
    constructor(private assistantService: AssistantService) {}

    @Post('services/assistant') 
    @HttpCode(200)
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('customer')
    assist(@Body() dto: AssistantDto) {
        return this.assistantService.assist(dto);
    }

    @Post('bookings/owner/assistant')
    @HttpCode(200)
    @UseGuards(AuthGuard, RolesGuard)
    @Roles('owner')
    assistOwner(@Req() req: AuthRequest, @Body() dto: OwnerAssistantDto) {
        return this.assistantService.assistOwner(req.user.sub, dto);
    }
}
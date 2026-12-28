import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AssistantDto } from '../services/dto/assistant.dto';
import { AssistantService } from './assistant.service';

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
}
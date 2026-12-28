import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { BookingsModule } from '../bookings/bookings.module';
import { ServicesModule } from '../services/services.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

@Module({
    imports: [ServicesModule, BookingsModule, AiModule],
    providers: [AssistantService],
    controllers: [AssistantController],
})
export class AssistantModule {}
import { Matches } from "class-validator";

export class RescheduleBookingDto {
    @Matches(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/, {
        message: 'startTime must be in the format "YYYY-MM-DD HH:MM"',
    })
    startTime: string;
}
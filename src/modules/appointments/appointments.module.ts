import { Module } from '@nestjs/common';
import { SlotsModule } from '../slots/slots.module.js';
import { AppointmentPolicyGuard } from './appointment-policy.guard.js';
import { AppointmentPolicy } from './appointment.policy.js';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';

@Module({
  imports: [SlotsModule],
  controllers: [AppointmentsController],
  providers: [
    AppointmentsService,
    AppointmentPolicy,
    AppointmentPolicyGuard,
  ],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}

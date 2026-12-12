import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RequestWithUser } from '../../common/types/http.types.js';
import { AppointmentPolicy } from './appointment.policy.js';
import { AppointmentsService } from './appointments.service.js';

@Injectable()
export class AppointmentPolicyGuard implements CanActivate {
  constructor(
    private readonly appointmentsService: AppointmentsService,
    private readonly appointmentPolicy: AppointmentPolicy,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const appointmentId = request.params['id'];
    const actor = request.user;

    if (!actor || typeof appointmentId !== 'string') {
      throw new NotFoundException('Appointment not found');
    }

    const appointment =
      this.appointmentsService.findByIdOrFail(appointmentId);

    if (!this.appointmentPolicy.canView(actor, appointment)) {
      throw new NotFoundException('Appointment not found');
    }

    return true;
  }
}

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RequestWithUser } from '../../common/types/http.types.js';
import {
  APPOINTMENT_POLICY_ACTION_KEY,
  type AppointmentPolicyAction,
} from './appointment-policy-action.decorator.js';
import { AppointmentPolicy } from './appointment.policy.js';
import { AppointmentsService } from './appointments.service.js';

@Injectable()
export class AppointmentPolicyGuard implements CanActivate {
  constructor(
    private readonly appointmentsService: AppointmentsService,
    private readonly appointmentPolicy: AppointmentPolicy,
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const appointmentId = request.params['id'];
    const actor = request.user;
    const action =
      this.reflector.getAllAndOverride<AppointmentPolicyAction>(
        APPOINTMENT_POLICY_ACTION_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? 'view';

    if (!actor || typeof appointmentId !== 'string') {
      throw new NotFoundException('Appointment not found');
    }

    const appointment =
      this.appointmentsService.findByIdOrFail(appointmentId);

    const canAccess =
      action === 'manage'
        ? this.appointmentPolicy.canManage(actor, appointment)
        : action === 'updateStatus'
          ? this.appointmentPolicy.canUpdateStatus(actor, appointment)
          : this.appointmentPolicy.canView(actor, appointment);

    if (!canAccess) {
      throw new NotFoundException('Appointment not found');
    }

    return true;
  }
}

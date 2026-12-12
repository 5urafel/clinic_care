import { SetMetadata } from '@nestjs/common';

export type AppointmentPolicyAction =
  | 'view'
  | 'manage'
  | 'updateStatus';

export const APPOINTMENT_POLICY_ACTION_KEY =
  'appointmentPolicyAction';

export const AppointmentPolicyAction = (
  action: AppointmentPolicyAction,
): MethodDecorator => SetMetadata(APPOINTMENT_POLICY_ACTION_KEY, action);

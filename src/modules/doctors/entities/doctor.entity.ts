import type { User } from '../../users/entities/user.entity.js';

export class DoctorProfile {
  id: string;
  specialty: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DoctorWithUser {
  profile: DoctorProfile;
  user: User;
}

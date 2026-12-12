import { DoctorResponseDto } from '../dto/doctor-response.dto.js';
import type { DoctorWithUser } from '../entities/doctor.entity.js';

export class DoctorMapper {
  static toResponse(doctor: DoctorWithUser): DoctorResponseDto {
    return {
      id: doctor.profile.id,
      name: doctor.user.name,
      email: doctor.user.email,
      role: doctor.user.role,
      specialty: doctor.profile.specialty,
      createdAt: doctor.profile.createdAt,
      updatedAt: doctor.profile.updatedAt,
    };
  }

  static toResponseList(doctors: DoctorWithUser[]): DoctorResponseDto[] {
    return doctors.map((doctor) => DoctorMapper.toResponse(doctor));
  }
}

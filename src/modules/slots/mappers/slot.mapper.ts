import { SlotResponseDto } from '../dto/slot-response.dto.js';
import type { AvailabilitySlot } from '../entities/slot.entity.js';

export class SlotMapper {
  static toResponse(slot: AvailabilitySlot): SlotResponseDto {
    return {
      id: slot.id,
      doctorId: slot.doctorId,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: slot.status,
      createdAt: slot.createdAt,
    };
  }

  static toResponseList(slots: AvailabilitySlot[]): SlotResponseDto[] {
    return slots.map((slot) => SlotMapper.toResponse(slot));
  }
}

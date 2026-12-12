import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DoctorsService } from '../doctors/doctors.service.js';
import { CreateSlotDto } from './dto/create-slot.dto.js';
import {
  AvailabilitySlot,
  SlotStatus,
} from './entities/slot.entity.js';

@Injectable()
export class SlotsService {
  private readonly logger = new Logger(SlotsService.name);
  private readonly slotsById = new Map<string, AvailabilitySlot>();

  constructor(private readonly doctorsService: DoctorsService) {}

  async create(
    doctorId: string,
    dto: CreateSlotDto,
  ): Promise<AvailabilitySlot> {
    this.doctorsService.findByIdOrFail(doctorId);
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    if (endTime <= startTime) {
      throw new BadRequestException(
        'endTime must be later than startTime',
      );
    }

    const overlaps = this.findByDoctorId(doctorId).some(
      (slot) =>
        startTime < slot.endTime &&
        slot.startTime < endTime,
    );

    if (overlaps) {
      throw new ConflictException(
        'This slot overlaps another slot for the doctor',
      );
    }

    const slot: AvailabilitySlot = {
      id: randomUUID(),
      doctorId,
      startTime,
      endTime,
      status: dto.status ?? SlotStatus.AVAILABLE,
      createdAt: new Date(),
    };

    this.slotsById.set(slot.id, slot);
    this.logger.log(`Created slot ${slot.id} for doctor ${doctorId}`);
    return slot;
  }

  findByDoctorId(doctorId: string): AvailabilitySlot[] {
    this.doctorsService.findByIdOrFail(doctorId);
    return Array.from(this.slotsById.values())
      .filter((slot) => slot.doctorId === doctorId)
      .sort((left, right) => left.startTime.getTime() - right.startTime.getTime());
  }

  findAvailableByDoctorId(doctorId: string): AvailabilitySlot[] {
    return this.findByDoctorId(doctorId).filter(
      (slot) => slot.status === SlotStatus.AVAILABLE,
    );
  }

  bookAvailableSlot(id: string): AvailabilitySlot {
    const slot = this.slotsById.get(id);

    if (!slot) {
      throw new NotFoundException(`Slot with id "${id}" not found`);
    }

    if (slot.status !== SlotStatus.AVAILABLE) {
      throw new ConflictException('This slot is no longer available');
    }

    slot.status = SlotStatus.BOOKED;
    this.logger.log(`Marked slot ${id} as booked`);
    return slot;
  }

  releaseSlot(id: string): AvailabilitySlot {
    const slot = this.slotsById.get(id);

    if (!slot) {
      throw new NotFoundException(`Slot with id "${id}" not found`);
    }

    if (slot.status !== SlotStatus.BOOKED) {
      throw new ConflictException('This slot is not currently booked');
    }

    slot.status = SlotStatus.AVAILABLE;
    this.logger.log(`Marked slot ${id} as available`);
    return slot;
  }

  moveBooking(
    oldSlotId: string,
    newSlotId: string,
    doctorId: string,
  ): { oldSlot: AvailabilitySlot; newSlot: AvailabilitySlot } {
    const oldSlot = this.slotsById.get(oldSlotId);
    const newSlot = this.slotsById.get(newSlotId);

    if (!oldSlot || !newSlot) {
      throw new NotFoundException('One of the requested slots was not found');
    }

    if (oldSlotId === newSlotId) {
      throw new ConflictException(
        'The new slot must be different from the current slot',
      );
    }

    if (
      oldSlot.doctorId !== doctorId ||
      newSlot.doctorId !== doctorId
    ) {
      throw new ConflictException(
        'The replacement slot must belong to the assigned doctor',
      );
    }

    if (oldSlot.status !== SlotStatus.BOOKED) {
      throw new ConflictException('The current slot is not booked');
    }

    if (newSlot.status !== SlotStatus.AVAILABLE) {
      throw new ConflictException(
        'The replacement slot is no longer available',
      );
    }

    oldSlot.status = SlotStatus.AVAILABLE;
    newSlot.status = SlotStatus.BOOKED;
    this.logger.log(
      `Moved booking from slot ${oldSlotId} to slot ${newSlotId}`,
    );
    return { oldSlot, newSlot };
  }

  remove(id: string, doctorId: string): void {
    const slot = this.slotsById.get(id);

    if (!slot || slot.doctorId !== doctorId) {
      throw new NotFoundException(`Slot with id "${id}" not found`);
    }

    this.slotsById.delete(id);
    this.logger.log(`Removed slot ${id} for doctor ${doctorId}`);
  }
}

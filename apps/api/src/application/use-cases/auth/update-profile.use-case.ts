import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import {
  USER_REPOSITORY,
  IUserRepository,
} from '../../../domain/repositories/user.repository.interface';
import { AuditLogService } from '../../services/audit-log.service';
import { AuditAction, UpdateProfileDto, UserDto } from '@procurement/shared-types';
import { toUserDto } from './user-dto.mapper';

@Injectable()
export class UpdateProfileUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    private readonly auditLogService: AuditLogService
  ) {}

  async execute(userId: string, dto: UpdateProfileDto): Promise<UserDto> {
    const existing = await this.userRepository.findById(userId);
    if (!existing) {
      throw new NotFoundException('User profile not found');
    }

    const updated = await this.userRepository.updateProfile(userId, dto);
    if (!updated) {
      throw new NotFoundException('User profile not found');
    }

    const updatedFields = Object.keys(dto).filter(
      (key) => (dto as Record<string, unknown>)[key] !== undefined
    );

    await this.auditLogService.log(
      AuditAction.PROFILE_UPDATE,
      'User',
      userId,
      userId,
      JSON.stringify({ updatedFields })
    );

    return toUserDto(updated);
  }
}

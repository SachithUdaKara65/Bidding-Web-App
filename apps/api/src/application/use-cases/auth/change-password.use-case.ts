import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import {
  USER_REPOSITORY,
  IUserRepository,
} from '../../../domain/repositories/user.repository.interface';
import { PASSWORD_HASHER, IPasswordHasher } from '../../ports/password-hasher.port';
import { AuditLogService } from '../../services/audit-log.service';
import { AuditAction, ChangePasswordDto } from '@procurement/shared-types';

@Injectable()
export class ChangePasswordUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: IPasswordHasher,
    private readonly auditLogService: AuditLogService
  ) {}

  async execute(userId: string, dto: ChangePasswordDto): Promise<{ message: string }> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    const isValidCurrent = await this.passwordHasher.compare(
      dto.currentPassword,
      user.passwordHash
    );
    if (!isValidCurrent) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('New password must be different from your current password');
    }

    const newHash = await this.passwordHasher.hash(dto.newPassword);
    await this.userRepository.updatePassword(userId, newHash);

    await this.auditLogService.log(
      AuditAction.PASSWORD_CHANGE,
      'User',
      userId,
      userId,
      'User changed account password'
    );

    return { message: 'Password updated successfully' };
  }
}

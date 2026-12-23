import { UserEntity } from '../entities/user.entity';
import { UserRole, UserStatus } from '@procurement/shared-types';

export interface CreateUserData {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status?: UserStatus;
}

export interface UpdateUserProfileData {
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  postalCode?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export interface IUserRepository {
  findById(id: string): Promise<UserEntity | null>;
  findByEmail(email: string): Promise<UserEntity | null>;
  create(data: CreateUserData): Promise<UserEntity>;
  updateStatus(id: string, status: UserStatus): Promise<UserEntity | null>;
  updateProfile(id: string, data: UpdateUserProfileData): Promise<UserEntity | null>;
  updatePassword(id: string, passwordHash: string): Promise<UserEntity | null>;
}

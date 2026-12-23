import { z } from 'zod';
import {
  UserRole,
  UserStatus,
  ItemCategory,
  ItemCondition,
  AuctionStatus,
  StorageBucket,
} from '@procurement/shared-types';

// Auth Validation Schemas
export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email({ message: 'Please provide a valid email address' })
    .max(255),
  password: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters long' })
    .max(128, { message: 'Password cannot exceed 128 characters' })
    .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter' })
    .regex(/[0-9]/, { message: 'Password must contain at least one number' }),
  firstName: z
    .string()
    .trim()
    .min(1, { message: 'First name is required' })
    .max(100),
  lastName: z
    .string()
    .trim()
    .min(1, { message: 'Last name is required' })
    .max(100),
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email({ message: 'Please provide a valid email address' }),
  password: z
    .string()
    .min(1, { message: 'Password is required' }),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z
    .string()
    .min(1, { message: 'Refresh token is required' }),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

const nullableTrimmed = (max: number, message: string) =>
  z
    .union([z.string().trim().max(max, { message }), z.null()])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null || value === '') return null;
      return value;
    });

export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, { message: 'First name is required' })
    .max(100, { message: 'First name cannot exceed 100 characters' })
    .optional(),
  lastName: z
    .string()
    .trim()
    .min(1, { message: 'Last name is required' })
    .max(100, { message: 'Last name cannot exceed 100 characters' })
    .optional(),
  phone: z
    .union([
      z
        .string()
        .trim()
        .max(30, { message: 'Phone number cannot exceed 30 characters' })
        .refine(
          (val) => val === '' || /^[+\d()\-\s]{6,30}$/.test(val),
          { message: 'Please provide a valid phone number' }
        ),
      z.null(),
    ])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null || value === '') return null;
      return value;
    }),
  address: nullableTrimmed(255, 'Address cannot exceed 255 characters'),
  city: nullableTrimmed(100, 'City cannot exceed 100 characters'),
  country: nullableTrimmed(100, 'Country cannot exceed 100 characters'),
  postalCode: nullableTrimmed(20, 'Postal code cannot exceed 20 characters'),
  bio: nullableTrimmed(500, 'Bio cannot exceed 500 characters'),
  avatarUrl: z
    .union([
      z.string().trim().url({ message: 'Avatar URL must be a valid URL' }).max(500),
      z.literal(''),
      z.null(),
    ])
    .optional()
    .transform((value) => {
      if (value === undefined) return undefined;
      if (value === null || value === '') return null;
      return value;
    }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, { message: 'Current password is required' }),
  newPassword: z
    .string()
    .min(8, { message: 'New password must be at least 8 characters long' })
    .max(128, { message: 'New password cannot exceed 128 characters' })
    .regex(/[A-Z]/, { message: 'New password must contain at least one uppercase letter' })
    .regex(/[0-9]/, { message: 'New password must contain at least one number' }),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// Item / Auction Validation Schemas
const categoryEnum = z.enum([
  ItemCategory.VEHICLES,
  ItemCategory.ELECTRONICS,
  ItemCategory.HOUSEHOLD,
  ItemCategory.LIFESTYLE,
  ItemCategory.LAND,
  ItemCategory.OTHER,
]);

const conditionEnum = z.enum([
  ItemCondition.NEW,
  ItemCondition.LIKE_NEW,
  ItemCondition.USED,
  ItemCondition.FOR_PARTS,
]);

export const s3ImageKeySchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9][a-z0-9-]*\/[0-9a-f-]{36}\/(?:raw\/)?[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$/i,
    { message: 'Invalid S3 image key format' }
  );

export const createItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { message: 'Item title must be at least 3 characters long' })
    .max(200),
  description: z
    .string()
    .trim()
    .min(10, { message: 'Description must be at least 10 characters long' })
    .max(5000),
  category: categoryEnum,
  condition: conditionEnum,
  startingPrice: z
    .number()
    .positive({ message: 'Starting price must be greater than 0' }),
  minBidIncrement: z
    .number()
    .positive({ message: 'Minimum bid increment must be greater than 0' })
    .optional(),
  buyNowPrice: z
    .number()
    .positive({ message: 'Buy Now price must be greater than 0' })
    .nullable()
    .optional(),
  endsAt: z
    .string()
    .datetime({ message: 'Auction end time must be a valid ISO 8601 date string' }),
  imageKeys: z
    .array(s3ImageKeySchema)
    .max(8, { message: 'Maximum 8 images allowed per item' })
    .optional(),
  imageUrls: z
    .array(z.string().url({ message: 'Each image must be a valid URL' }))
    .max(8, { message: 'Maximum 8 images allowed per item' })
    .optional(),
  publishNow: z.boolean().optional(),
}).refine(
  (data) => new Date(data.endsAt) > new Date(),
  {
    message: 'Auction end time must be in the future',
    path: ['endsAt'],
  }
).refine(
  (data) => data.buyNowPrice == null || data.buyNowPrice > data.startingPrice,
  {
    message: 'Buy Now price must be greater than the starting price',
    path: ['buyNowPrice'],
  }
);

export type CreateItemInput = z.infer<typeof createItemSchema>;

export const updateItemSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  category: categoryEnum.optional(),
  condition: conditionEnum.optional(),
  startingPrice: z.number().positive().optional(),
  minBidIncrement: z.number().positive().optional(),
  buyNowPrice: z.number().positive().nullable().optional(),
  endsAt: z.string().datetime().optional(),
  imageKeys: z.array(s3ImageKeySchema).max(8).optional(),
  imageUrls: z.array(z.string().url()).max(8).optional(),
});

export type UpdateItemInput = z.infer<typeof updateItemSchema>;

export const publicItemQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: categoryEnum.optional(),
  condition: conditionEnum.optional(),
  status: z
    .enum([
      AuctionStatus.ACTIVE,
      AuctionStatus.ENDED,
      AuctionStatus.SOLD,
    ])
    .optional(),
  minPrice: z.coerce.number().positive().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  sort: z
    .enum(['ending_soon', 'newest', 'price_asc', 'price_desc'])
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export type PublicItemQueryInput = z.infer<typeof publicItemQuerySchema>;

// Bid Validation Schemas
export const placeBidSchema = z.object({
  amount: z
    .number()
    .positive({ message: 'Bid amount must be greater than 0' }),
});

export type PlaceBidInput = z.infer<typeof placeBidSchema>;

// Order Validation Schemas
export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(500, { message: 'Cancellation reason cannot exceed 500 characters' })
    .optional(),
});

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

// Storage Upload Schema
export const generateUploadUrlSchema = z.object({
  bucket: z.enum([StorageBucket.ITEM_IMAGES]),
  fileName: z.string().trim().min(1).max(255),
  fileType: z
    .string()
    .trim()
    .regex(/^image\/(jpeg|jpg|png|webp|gif)$/i, {
      message: 'Only JPEG, PNG, WebP, or GIF images are allowed',
    }),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024, { message: 'Image size cannot exceed 10MB' }),
  itemId: z.string().uuid().optional(),
});

export type GenerateUploadUrlInput = z.infer<typeof generateUploadUrlSchema>;

// Admin Validation Schemas
export const updateUserStatusSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.INACTIVE, UserStatus.SUSPENDED], {
    errorMap: () => ({ message: 'Status must be ACTIVE, INACTIVE, or SUSPENDED' }),
  }),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

export const adminUserQuerySchema = z.object({
  role: z.enum([UserRole.USER, UserRole.ADMIN]).optional(),
  status: z.enum([UserStatus.ACTIVE, UserStatus.INACTIVE, UserStatus.SUSPENDED]).optional(),
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export type AdminUserQueryInput = z.infer<typeof adminUserQuerySchema>;

export const auditLogQuerySchema = z.object({
  action: z.string().trim().optional(),
  resource: z.string().trim().optional(),
  userId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;

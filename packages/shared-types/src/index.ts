// Modern TypeScript Enums (as const objects)
export const UserRole = {
  USER: 'USER',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const ItemCategory = {
  VEHICLES: 'VEHICLES',
  ELECTRONICS: 'ELECTRONICS',
  HOUSEHOLD: 'HOUSEHOLD',
  LIFESTYLE: 'LIFESTYLE',
  LAND: 'LAND',
  OTHER: 'OTHER',
} as const;
export type ItemCategory = (typeof ItemCategory)[keyof typeof ItemCategory];

export const ItemCondition = {
  NEW: 'NEW',
  LIKE_NEW: 'LIKE_NEW',
  USED: 'USED',
  FOR_PARTS: 'FOR_PARTS',
} as const;
export type ItemCondition = (typeof ItemCondition)[keyof typeof ItemCondition];

export const AuctionStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  ENDED: 'ENDED',
  SOLD: 'SOLD',
  CANCELLED: 'CANCELLED',
} as const;
export type AuctionStatus = (typeof AuctionStatus)[keyof typeof AuctionStatus];

export const OrderStatus = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

// User & Auth Interfaces
export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  postalCode: string | null;
  bio: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileDto {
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

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface UserProfileSummaryDto {
  listedCount: number;
  bidsCount: number;
  activeBidsCount: number;
  wonCount: number;
  soldCount: number;
  rating: number | null;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface AuthResponseDto {
  user: UserDto;
  tokens: AuthTokensDto;
}

export interface RegisterDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RefreshTokenDto {
  refreshToken: string;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Goods / Auction Item Interfaces
export interface ItemImageDto {
  id: string;
  imageUrl: string;
  fileKey?: string | null;
  thumbnailUrl?: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface ItemSellerDto {
  id: string;
  firstName: string;
  lastName: string;
}

export interface ItemDto {
  id: string;
  sellerId: string;
  seller?: ItemSellerDto;
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  startingPrice: number;
  minBidIncrement: number;
  currentHighestBid: number | null;
  buyNowPrice: number | null;
  status: AuctionStatus;
  startsAt: string;
  endsAt: string;
  images?: ItemImageDto[];
  bidCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateItemDto {
  title: string;
  description: string;
  category: ItemCategory;
  condition: ItemCondition;
  startingPrice: number;
  minBidIncrement?: number;
  buyNowPrice?: number | null;
  endsAt: string; // ISO 8601 string
  imageKeys?: string[];
  imageUrls?: string[];
  publishNow?: boolean;
}

export interface UpdateItemDto {
  title?: string;
  description?: string;
  category?: ItemCategory;
  condition?: ItemCondition;
  startingPrice?: number;
  minBidIncrement?: number;
  buyNowPrice?: number | null;
  endsAt?: string;
  imageKeys?: string[];
  imageUrls?: string[];
}

export interface PublicItemQueryDto {
  search?: string;
  category?: ItemCategory;
  condition?: ItemCondition;
  status?: AuctionStatus;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'ending_soon' | 'newest' | 'price_asc' | 'price_desc';
  limit?: number;
  offset?: number;
}

// Bid Interfaces
export interface BidBidderDto {
  id: string;
  firstName: string;
  lastName: string;
}

export interface BidDto {
  id: string;
  itemId: string;
  bidderId: string;
  bidder?: BidBidderDto;
  amount: number;
  createdAt: string;
  item?: {
    id: string;
    title: string;
    status: AuctionStatus;
    currentHighestBid: number | null;
    endsAt: string;
    images?: ItemImageDto[];
  };
}

export interface PlaceBidDto {
  amount: number;
}

// Order / Winner Settlement
export interface AuctionOrderDto {
  id: string;
  itemId: string;
  winningBidId: string | null;
  buyerId: string;
  sellerId: string;
  finalPrice: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
  item?: ItemDto;
  buyer?: ItemSellerDto;
  seller?: ItemSellerDto;
}

export interface CancelOrderDto {
  reason?: string;
}

// Real-time WebSocket Event Payloads
export interface AuctionBidPlacedEvent {
  itemId: string;
  bid: BidDto;
  currentHighestBid: number;
  bidCount: number;
  endsAt: string;
  extended: boolean;
}

export interface AuctionClosedEvent {
  itemId: string;
  status: AuctionStatus;
  finalPrice: number | null;
  winnerId: string | null;
  winnerName: string | null;
}

// Storage & Audit Logging & Admin
export const StorageBucket = {
  ITEM_IMAGES: 'item-images',
} as const;
export type StorageBucket = (typeof StorageBucket)[keyof typeof StorageBucket];

export interface GenerateUploadUrlDto {
  bucket: StorageBucket;
  fileName: string;
  fileType: string;
  fileSize: number;
  itemId?: string;
}

export interface UploadUrlResponseDto {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  bucket: StorageBucket;
  expiresIn: number;
}

export const AuditAction = {
  USER_REGISTER: 'USER_REGISTER',
  USER_LOGIN: 'USER_LOGIN',
  LOGIN_FAILED: 'LOGIN_FAILED',
  PROFILE_UPDATE: 'PROFILE_UPDATE',
  PASSWORD_CHANGE: 'PASSWORD_CHANGE',
  ITEM_CREATE: 'ITEM_CREATE',
  ITEM_UPDATE: 'ITEM_UPDATE',
  ITEM_PUBLISH: 'ITEM_PUBLISH',
  ITEM_CANCEL: 'ITEM_CANCEL',
  BID_PLACE: 'BID_PLACE',
  BUY_NOW: 'BUY_NOW',
  AUCTION_END: 'AUCTION_END',
  ORDER_PAY: 'ORDER_PAY',
  ORDER_COMPLETE: 'ORDER_COMPLETE',
  ORDER_CANCEL: 'ORDER_CANCEL',
  USER_STATUS_CHANGE: 'USER_STATUS_CHANGE',
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];

export interface AuditLogDto {
  id: string;
  userId: string | null;
  userEmail?: string | null;
  action: string;
  resource: string;
  resourceId: string | null;
  details: string | null;
  ipAddress: string | null;
  timestamp: string;
}

export interface AuditLogQueryDto {
  action?: string;
  resource?: string;
  userId?: string;
  limit?: number;
  offset?: number;
}

export interface PlatformStatsDto {
  totalItems: number;
  activeAuctions: number;
  soldItems: number;
  endedItems: number;
  totalBids: number;
  totalUsers: number;
  totalSalesValue: number;
}

export interface WorkflowStatsDto {
  items: number;
  bids: number;
  activeAuctions: number;
  soldItems: number;
}

export interface AdminUserListQueryDto {
  role?: UserRole;
  status?: UserStatus;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface UpdateUserStatusDto {
  status: UserStatus;
}

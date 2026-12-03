// Modern TypeScript Enums (as const objects)
export const UserRole = {
  BUYER: 'BUYER',
  BIDDER: 'BIDDER',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const UserStatus = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const OrganizationType = {
  BUYER: 'BUYER',
  VENDOR: 'VENDOR',
} as const;
export type OrganizationType = (typeof OrganizationType)[keyof typeof OrganizationType];

export const TenderStatus = {
  DRAFT: 'DRAFT',
  PUBLISHED: 'PUBLISHED',
  OPEN_FOR_BIDDING: 'OPEN_FOR_BIDDING',
  CLOSED: 'CLOSED',
  UNDER_EVALUATION: 'UNDER_EVALUATION',
  AWARDED: 'AWARDED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type TenderStatus = (typeof TenderStatus)[keyof typeof TenderStatus];

export const BidStatus = {
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
} as const;
export type BidStatus = (typeof BidStatus)[keyof typeof BidStatus];

// User & Auth Interfaces
export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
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
  role: typeof UserRole.BUYER | typeof UserRole.BIDDER;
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

// Organization Interfaces
export interface OrganizationDto {
  id: string;
  name: string;
  registrationNumber: string;
  type: OrganizationType;
  address?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationDto {
  name: string;
  description: string;
  registrationNumber: string;
  type: OrganizationType;
  address?: string;
}

export interface UpdateOrganizationDto {
  name?: string;
  address?: string;
}

// Tender Interfaces
export interface TenderDocumentDto {
  id: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  uploadedAt: string;
}

export interface TenderDto {
  id: string;
  title: string;
  description: string;
  category: string;
  estimatedBudget?: number | null;
  status: TenderStatus;
  submissionDeadline: string;
  openingDate: string;
  buyerOrgId: string;
  buyerOrg?: {
    id: string;
    name: string;
    registrationNumber: string;
  };
  documents?: TenderDocumentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateTenderDto {
  title: string;
  description: string;
  category: string;
  estimatedBudget?: number;
  submissionDeadline: string; // ISO 8601 string
  openingDate: string;        // ISO 8601 string
  buyerOrgId: string;
}

export interface UpdateTenderDto {
  title?: string;
  description?: string;
  category?: string;
  estimatedBudget?: number;
  submissionDeadline?: string;
  openingDate?: string;
}

export interface PublicTenderQueryDto {
  search?: string;
  category?: string;
  minBudget?: number;
  maxBudget?: number;
  status?: TenderStatus;
  limit?: number;
  offset?: number;
}

// Bid Interfaces
export interface BidDocumentDto {
  id: string;
  fileName: string;
  fileUrl: string;
  documentType: string;
  uploadedAt: string;
}

export interface BidDto {
  id: string;
  tenderId: string;
  bidderOrgId: string;
  bidderOrg?: {
    id: string;
    name: string;
    registrationNumber: string;
  };
  bidderUserId: string;
  technicalProposal: string;
  financialProposalAmount: number;
  isSealed: boolean;
  status: BidStatus;
  documents?: BidDocumentDto[];
  submittedAt: string;
  updatedAt: string;
}

export interface MaskedBidDto {
  id: string;
  tenderId: string;
  bidderOrgId: string;
  bidderOrg?: {
    id: string;
    name: string;
  };
  isSealed: true;
  status: BidStatus;
  submittedAt: string;
}

export interface SubmitBidDto {
  bidderOrgId: string;
  technicalProposal: string;
  financialProposalAmount: number;
}

// ─── Phase 4: Evaluation & Awarding ─────────────────────────────────────────

export interface BidEvaluationDto {
  id: string;
  bidId: string;
  evaluatorId: string;
  technicalScore: number;    // 0–100
  financialScore: number;    // 0–100
  totalScore: number;        // weighted composite
  comments?: string | null;
  evaluatedAt: string;
}

export interface SubmitEvaluationDto {
  technicalScore: number;
  financialScore: number;
  comments?: string;
}

export interface TenderEvaluationSummaryDto {
  tenderId: string;
  tenderTitle: string;
  status: TenderStatus;
  bids: Array<{
    bid: BidDto;
    evaluations: BidEvaluationDto[];
    averageTechnicalScore: number;
    averageFinancialScore: number;
    averageTotalScore: number;
  }>;
}

export interface AwardTenderDto {
  winningBidId: string;
  awardNotes?: string;
}

export interface TenderAwardDto {
  id: string;
  tenderId: string;
  winningBidId: string;
  winningBid?: BidDto;
  awardNotes?: string | null;
  awardedAt: string;
}

// ─── Phase 5: Storage, Audit Logging & Admin Dashboard ─────────────────────

export const StorageBucket = {
  TENDER_DOCUMENTS: 'tender-documents',
  BID_SUBMISSIONS: 'bid-submissions',
} as const;
export type StorageBucket = (typeof StorageBucket)[keyof typeof StorageBucket];

export interface GenerateUploadUrlDto {
  bucket: StorageBucket;
  fileName: string;
  fileType: string;
  fileSize: number;
  tenderId?: string;
  bidId?: string;
  documentType?: string;
}

export interface UploadUrlResponseDto {
  uploadUrl: string;
  fileKey: string;
  documentId: string;
  bucket: StorageBucket;
  expiresIn: number;
}

export interface DownloadUrlResponseDto {
  downloadUrl: string;
  fileName: string;
  fileType: string;
  documentId: string;
  expiresIn: number;
}

export const AuditAction = {
  USER_REGISTER: 'USER_REGISTER',
  USER_LOGIN: 'USER_LOGIN',
  LOGIN_FAILED: 'LOGIN_FAILED',
  TENDER_CREATE: 'TENDER_CREATE',
  TENDER_UPDATE: 'TENDER_UPDATE',
  TENDER_PUBLISH: 'TENDER_PUBLISH',
  TENDER_CANCEL: 'TENDER_CANCEL',
  BID_SUBMIT: 'BID_SUBMIT',
  BID_WITHDRAW: 'BID_WITHDRAW',
  BID_OPEN: 'BID_OPEN',
  BID_EVALUATE: 'BID_EVALUATE',
  TENDER_AWARD: 'TENDER_AWARD',
  DOCUMENT_UPLOAD: 'DOCUMENT_UPLOAD',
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
  totalTenders: number;
  openTenders: number;
  underEvaluationTenders: number;
  awardedTenders: number;
  totalBids: number;
  totalUsers: number;
  totalBuyers: number;
  totalBidders: number;
  totalAwardedValue: number;
}

export interface WorkflowStatsDto {
  totalTenders: number;
  totalBids: number;
  evaluatedOffers: number;
  awardedContracts: number;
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

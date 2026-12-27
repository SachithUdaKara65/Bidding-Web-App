export type UserRole = "USER" | "ADMIN";
export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type ItemCategory = "VEHICLES" | "ELECTRONICS" | "HOUSEHOLD" | "LIFESTYLE" | "LAND" | "OTHER";
export type ItemCondition = "NEW" | "LIKE_NEW" | "USED" | "FOR_PARTS";
export type AuctionStatus = "DRAFT" | "ACTIVE" | "ENDED" | "SOLD" | "CANCELLED";
export type OrderStatus = "PENDING_PAYMENT" | "COMPLETED" | "CANCELLED";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string | null;
  postalCode?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateProfilePayload {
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

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UserProfileSummary {
  listedCount: number;
  bidsCount: number;
  activeBidsCount: number;
  wonCount: number;
  soldCount: number;
  rating: number | null;
}

export interface Session {
  user: User;
  tokens: { accessToken: string; refreshToken: string };
}

export interface ItemImage {
  id: string;
  imageUrl: string;
  fileKey?: string | null;
  thumbnailUrl?: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  bucket: string;
  expiresIn: number;
}

export interface Item {
  id: string;
  sellerId: string;
  seller?: { id: string; firstName: string; lastName: string };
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
  images?: ItemImage[];
  bidCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Bid {
  id: string;
  itemId: string;
  bidderId: string;
  bidder?: { id: string; firstName: string; lastName: string };
  amount: number;
  createdAt: string;
  item?: {
    id: string;
    title: string;
    status: AuctionStatus;
    currentHighestBid: number | null;
    endsAt: string;
    images?: ItemImage[];
  };
}

export interface AuctionOrder {
  id: string;
  itemId: string;
  winningBidId: string | null;
  buyerId: string;
  sellerId: string;
  finalPrice: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
  item?: Item;
  buyer?: { id: string; firstName: string; lastName: string };
  seller?: { id: string; firstName: string; lastName: string };
}

export interface AuctionBidPlacedEvent {
  itemId: string;
  bid: Bid;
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


export interface RecommendedItem {
  itemId: string;
  title: string;
  category: ItemCategory;
  condition: ItemCondition;
  startingPrice: number;
  currentHighestBid: number | null;
  buyNowPrice: number | null;
  endsAt: string | null;
  bidCount: number;
  coverImage: string | null;
  score: number;
  reason: string;
}

export interface ListingAssistResult {
  suggestedCategory: ItemCategory;
  confidence: number;
  suggestedStartingPrice: number | null;
  priceRange: { min: number; max: number } | null;
  comparableCount: number;
  source: "ai" | "fallback";
}
export interface ApiError extends Error {
  status?: number;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1").replace(/\/$/, "");
const SESSION_KEY = "bidly-session";

export function getSocketBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return process.env.NEXT_PUBLIC_WS_URL.replace(/\/$/, "");
  }
  return API_BASE.replace(/\/api\/v1$/, "");
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    window.localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(session: Session) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function updateSessionUser(user: User) {
  const current = getSession();
  if (!current) return;
  saveSession({ ...current, user: { ...current.user, ...user } });
  window.dispatchEvent(new CustomEvent("bidly-session-updated", { detail: user }));
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
}

export async function logoutSession() {
  const current = getSession();
  if (current?.tokens.accessToken) {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${current.tokens.accessToken}` },
      });
    } catch {
      // Clear local session even if backend is unreachable
    }
  }
  clearSession();
}

function getErrorMessage(body: unknown, fallback: string) {
  if (typeof body === "string" && body) return body;
  if (body && typeof body === "object" && "message" in body) {
    const details = body as { errors?: unknown; message?: unknown };
    if (Array.isArray(details.errors)) {
      const messages = details.errors.flatMap((detail) => {
        if (!detail || typeof detail !== "object") return [];
        const issue = detail as { field?: unknown; message?: unknown };
        if (typeof issue.message !== "string") return [];
        return [`${typeof issue.field === "string" ? `${issue.field}: ` : ""}${issue.message}`];
      });
      if (messages.length) return messages.join("; ");
    }

    const message = details.message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
  }
  return fallback;
}

async function refreshSession(): Promise<boolean> {
  const current = getSession();
  if (!current?.tokens.refreshToken) return false;
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: current.tokens.refreshToken }),
    });
    if (!response.ok) {
      clearSession();
      return false;
    }
    const tokens = (await response.json()) as Session["tokens"];
    saveSession({ ...current, tokens });
    return true;
  } catch {
    return false;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const makeRequest = () => {
    const headers = new Headers(options.headers);
    const session = getSession();
    if (session?.tokens.accessToken) headers.set("Authorization", `Bearer ${session.tokens.accessToken}`);
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    return fetch(`${API_BASE}${path}`, { ...options, headers });
  };

  let response: Response;
  try {
    response = await makeRequest();
  } catch {
    const error = new Error(`Could not connect to the API at ${API_BASE}. Check that the API is running.`) as ApiError;
    throw error;
  }

  if (response.status === 401 && retry && (await refreshSession())) {
    return apiRequest<T>(path, options, false);
  }

  const body = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (!response.ok) {
    if (response.status === 401) clearSession();
    const error = new Error(getErrorMessage(body, `Request failed (${response.status})`)) as ApiError;
    error.status = response.status;
    throw error;
  }
  return body as T;
}

export function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && String(value).trim()) params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function uploadItemImageToS3(
  file: File,
  itemId?: string,
): Promise<UploadUrlResponse> {
  const presigned = await apiRequest<UploadUrlResponse>("/storage/upload-url", {
    method: "POST",
    body: JSON.stringify({
      bucket: "item-images",
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      ...(itemId ? { itemId } : {}),
    }),
  });

  const putRes = await fetch(presigned.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });

  if (!putRes.ok) {
    const responseBody = await putRes.text();
    const errorCode = responseBody.match(/<Code>([^<]+)<\/Code>/i)?.[1];
    const errorMessage = responseBody.match(/<Message>([^<]+)<\/Message>/i)?.[1];
    const detail = errorCode
      ? `: ${errorCode}${errorMessage ? ` - ${errorMessage}` : ""}`
      : "";
    throw new Error(`Direct S3 upload failed (${putRes.status})${detail}`);
  }

  return presigned;
}

export function payOrder(orderId: string): Promise<AuctionOrder> {
  return apiRequest<AuctionOrder>(`/orders/${orderId}/pay`, { method: "POST" });
}

export function completeOrder(orderId: string): Promise<AuctionOrder> {
  return apiRequest<AuctionOrder>(`/orders/${orderId}/complete`, { method: "POST" });
}

export function cancelOrder(orderId: string, reason?: string): Promise<AuctionOrder> {
  const trimmed = reason?.trim();
  return apiRequest<AuctionOrder>(`/orders/${orderId}/cancel`, {
    method: "POST",
    body: JSON.stringify(trimmed ? { reason: trimmed } : {}),
  });
}

export function getCurrentProfile(): Promise<User> {
  return apiRequest<User>("/auth/me");
}

export function updateProfile(payload: UpdateProfilePayload): Promise<User> {
  return apiRequest<User>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function getProfileSummary(): Promise<UserProfileSummary> {
  return apiRequest<UserProfileSummary>("/auth/me/summary");
}

export function changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
  return apiRequest<{ message: string }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

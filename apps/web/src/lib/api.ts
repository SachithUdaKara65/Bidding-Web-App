export type UserRole = "BUYER" | "BIDDER" | "ADMIN";
export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";
export type TenderStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "OPEN_FOR_BIDDING"
  | "CLOSED"
  | "UNDER_EVALUATION"
  | "AWARDED"
  | "COMPLETED"
  | "CANCELLED";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
}

export interface Session {
  user: User;
  tokens: { accessToken: string; refreshToken: string };
}

export interface Tender {
  id: string;
  title: string;
  description: string;
  category: string;
  estimatedBudget?: number | null;
  status: TenderStatus;
  submissionDeadline: string;
  openingDate: string;
  buyerOrgId: string;
  buyerOrg?: { id: string; name: string };
  createdAt: string;
}

export interface Bid {
  id: string;
  tenderId: string;
  bidderOrgId: string;
  bidderOrg?: { id: string; name: string };
  technicalProposal?: string;
  financialProposalAmount?: number;
  isSealed?: boolean;
  status: "SUBMITTED" | "UNDER_REVIEW" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
  submittedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  registrationNumber: string;
  type: "BUYER" | "VENDOR";
  address?: string | null;
}

export interface ApiError extends Error {
  status?: number;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api/v1").replace(/\/$/, "");
const SESSION_KEY = "bidly-session";
const organizationKey = (userId?: string) => `bidly-organization-id:${userId || "default"}`;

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

export function getOrganizationId(userId?: string) {
  return typeof window === "undefined" ? "" : window.localStorage.getItem(organizationKey(userId)) || "";
}

export function saveOrganizationId(id: string, userId?: string) {
  window.localStorage.setItem(organizationKey(userId), id);
}

export function clearSession() {
  window.localStorage.removeItem(SESSION_KEY);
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

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const current = getSession();
    if (!current?.tokens.refreshToken) return false;
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.tokens.refreshToken }),
      });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          clearSession();
        }
        return false;
      }
      const tokens = (await response.json()) as Session["tokens"];
      saveSession({ ...current, tokens });
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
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

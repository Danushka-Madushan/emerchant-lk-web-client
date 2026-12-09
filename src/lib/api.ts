const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8787"
).replace(/\/+$/, "");

export const SERVICE_URL = (
  import.meta.env.VITE_SERVICE_URL || "http://localhost:5175"
).replace(/\/+$/, "");

const TOKEN_KEY = "emerchant_merchant_token";

export function getMerchantToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setMerchantToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearMerchantToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export type PaymentStatus = "PENDING" | "PROCESSING" | "VERIFIED" | "REJECTED";

export interface OrderItemDTO {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface OcrSignalDTO {
  code: string;
  weight: number;
  detail: string;
}

export interface ReceiptSubmissionDTO {
  id: string;
  paymentId: string;
  ocrReceiptId: string | null;
  imageUrl: string;
  imageDisplayUrl: string | null;
  riskScore: number | null;
  riskLevel: string | null;
  recommendation: string | null;
  detectedBank: string | null;
  extractedAmount: string | null;
  extractedReference: string | null;
  extractedDatetime: string | null;
  extractedAccount: string | null;
  extractedStatus: string | null;
  signals: OcrSignalDTO[];
  verdict: string;
  createdAt: string;
}

export interface PaymentDTO {
  id: string;
  orderId: string;
  merchantName: string;
  amount: string;
  currency: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string | null;
  buyerPhone: string | null;
  items: OrderItemDTO[];
  stockHoldMinutes: number;
  stockHoldExpiresAt: string | null;
  courierName: string | null;
  trackingNumber: string | null;
  status: PaymentStatus;
  paymentLink: string;
  createdAt: string;
  latestReceipt: ReceiptSubmissionDTO | null;
}

export interface InventoryItemDTO {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  unitPrice: string;
  stockQuantity: number;
  isActive: boolean;
}

export interface MerchantProfileDTO {
  id: string;
  email: string;
  role: string;
  merchant: {
    id: string;
    businessName: string;
    contactName: string;
    bankName: string;
    accountNumber: string;
    accountHolder: string | null;
    plan: string;
    status: string;
  } | null;
}

async function apiFetch<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getMerchantToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (HTTP ${res.status})`);
  }
  return data;
}

export async function merchantLogin(email: string, password: string) {
  const res = await apiFetch<{ token: string; user: MerchantProfileDTO }>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
    false
  );
  setMerchantToken(res.token);
  return res;
}

export async function getMe() {
  return apiFetch<{ user: MerchantProfileDTO }>("/api/auth/me");
}

export async function listPayments() {
  return apiFetch<{ payments: PaymentDTO[] }>("/api/merchant/payments");
}

export async function createPayment(payload: {
  orderId: string;
  amount: number;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
  buyerPhone?: string;
  stockHoldMinutes?: number;
  items?: OrderItemDTO[];
}) {
  return apiFetch<{ payment: PaymentDTO }>("/api/merchant/payments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function submitVerdict(
  paymentId: string,
  payload: {
    verdict: "approved" | "rejected_fraud";
    courierName?: string;
    trackingNumber?: string;
  }
) {
  return apiFetch<{ payment: PaymentDTO }>(
    `/api/merchant/payments/${encodeURIComponent(paymentId)}/verdict`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function listInventory() {
  return apiFetch<{ items: InventoryItemDTO[] }>("/api/merchant/inventory");
}

export async function createInventoryItem(payload: {
  sku: string;
  name: string;
  description?: string;
  unitPrice: number;
  stockQuantity: number;
}) {
  return apiFetch<{ item: InventoryItemDTO }>("/api/merchant/inventory", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateInventoryItem(
  id: string,
  payload: { stockQuantity?: number; unitPrice?: number; isActive?: boolean }
) {
  return apiFetch<{ item: InventoryItemDTO }>(
    `/api/merchant/inventory/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) }
  );
}

export async function deleteInventoryItem(id: string) {
  return apiFetch<{ deleted: boolean }>(
    `/api/merchant/inventory/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

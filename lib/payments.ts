import type { Payment, ReceiptSubmission } from "@prisma/client";
import { getReceiptPortalBaseUrl } from "@/app/constant/config";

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
  sourceFileName: string | null;
  sourceFileType: string | null;
  wasPdfConverted: boolean;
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
  ocrPayload: Record<string, unknown> | null;
  verdict: string;
  verdictAt: string | null;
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
  status: "PENDING" | "PROCESSING" | "VERIFIED" | "REJECTED";
  paymentLink: string;
  createdAt: string;
  updatedAt: string;
  latestReceipt: ReceiptSubmissionDTO | null;
  receipts: ReceiptSubmissionDTO[];
}

export type PaymentWithReceipts = Payment & {
  receipts: ReceiptSubmission[];
};

export function buildPaymentLink(paymentId: string): string {
  return `${getReceiptPortalBaseUrl()}/slip_upload/${encodeURIComponent(paymentId)}`;
}

function parseOrderItems(raw: unknown): OrderItemDTO[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null
    )
    .map((item) => ({
      name: String(item.name ?? "Order item"),
      quantity: Math.max(1, Number(item.quantity ?? 1) || 1),
      unitPrice: Math.max(0, Number(item.unitPrice ?? 0) || 0),
    }));
}

function parseSignals(raw: unknown): OcrSignalDTO[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (sig): sig is Record<string, unknown> =>
        typeof sig === "object" && sig !== null
    )
    .map((sig) => ({
      code: String(sig.code ?? ""),
      weight: Number(sig.weight ?? 0) || 0,
      detail: String(sig.detail ?? ""),
    }));
}

export function serializeReceipt(r: ReceiptSubmission): ReceiptSubmissionDTO {
  return {
    id: r.id,
    paymentId: r.paymentId,
    ocrReceiptId: r.ocrReceiptId,
    imageUrl: r.imageUrl,
    imageDisplayUrl: r.imageDisplayUrl,
    sourceFileName: r.sourceFileName,
    sourceFileType: r.sourceFileType,
    wasPdfConverted: r.wasPdfConverted,
    riskScore: r.riskScore,
    riskLevel: r.riskLevel,
    recommendation: r.recommendation,
    detectedBank: r.detectedBank,
    extractedAmount: r.extractedAmount,
    extractedReference: r.extractedReference,
    extractedDatetime: r.extractedDatetime,
    extractedAccount: r.extractedAccount,
    extractedStatus: r.extractedStatus,
    signals: parseSignals(r.signals),
    ocrPayload:
      r.ocrPayload && typeof r.ocrPayload === "object" && !Array.isArray(r.ocrPayload)
        ? (r.ocrPayload as Record<string, unknown>)
        : null,
    verdict: r.verdict,
    verdictAt: r.verdictAt ? r.verdictAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  };
}

export function serializePayment(p: PaymentWithReceipts): PaymentDTO {
  const receipts = p.receipts.map(serializeReceipt);
  return {
    id: p.id,
    orderId: p.orderId,
    merchantName: p.merchantName,
    amount: p.amount.toFixed(2),
    currency: p.currency,
    bankName: p.bankName,
    accountNumber: p.accountNumber,
    accountHolder: p.accountHolder,
    buyerPhone: p.buyerPhone,
    items: parseOrderItems(p.items),
    stockHoldMinutes: p.stockHoldMinutes,
    stockHoldExpiresAt: p.stockHoldExpiresAt
      ? p.stockHoldExpiresAt.toISOString()
      : null,
    courierName: p.courierName,
    trackingNumber: p.trackingNumber,
    status: p.status,
    paymentLink: p.paymentLink,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    latestReceipt: receipts[0] ?? null,
    receipts,
  };
}

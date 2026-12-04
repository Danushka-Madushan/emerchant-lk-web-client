"use client";

import { useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { PaymentDTO } from "@/lib/payments";
import { CopyButton } from "./CopyButton";

interface ReceiptInspectorProps {
  payment: PaymentDTO | null;
  onUpdated: (payment: PaymentDTO) => void;
}

function RiskBadge({ level, score }: { level: string | null; score: number | null }) {
  const normalized = (level ?? "").toLowerCase();
  const classes =
    normalized === "low"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : normalized === "medium"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : normalized === "high"
          ? "border-rose-200 bg-rose-50 text-rose-700"
          : "border-slate-200 bg-slate-50 text-slate-700";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${classes}`}
    >
      {normalized === "low" ? (
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span>
        {score !== null ? `Risk ${score}/100` : "Risk N/A"}
        {level ? ` (${level})` : ""}
      </span>
    </span>
  );
}

export function ReceiptInspector({
  payment,
  onUpdated,
}: ReceiptInspectorProps) {
  const [courierName, setCourierName] = useState(
    payment?.courierName ?? "Local Express"
  );
  const [trackingNumber, setTrackingNumber] = useState(
    payment?.trackingNumber ?? ""
  );
  const [submittingVerdict, setSubmittingVerdict] = useState<
    "approved" | "rejected_fraud" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  if (!payment) {
    return (
      <section
        aria-label="Receipt inspector"
        className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs"
      >
        <p className="text-sm text-slate-600">
          Select a payment from the list to inspect its link, uploaded slip,
          and OCR verification output.
        </p>
      </section>
    );
  }

  const receipt = payment.latestReceipt;
  const buyerTrustRaw = receipt?.ocrPayload?.buyer_trust as
    | {
        phone?: string;
        trust_score?: number;
        flagged_count?: number;
        verified_count?: number;
        low_trust_warning?: boolean;
        warning_banner?: string | null;
      }
    | undefined;

  async function handleVerdict(verdict: "approved" | "rejected_fraud") {
    if (!payment) return;
    setError(null);
    setWarning(null);
    setSubmittingVerdict(verdict);

    try {
      const res = await fetch(
        `/api/payments/${encodeURIComponent(payment.id)}/verdict`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verdict,
            courierName: courierName.trim() || undefined,
            trackingNumber: trackingNumber.trim() || undefined,
          }),
        }
      );

      const data = (await res.json().catch(() => ({}))) as {
        payment?: PaymentDTO;
        ocrSyncWarning?: string | null;
        error?: string;
      };

      if (!res.ok || !data.payment) {
        throw new Error(data.error ?? `Failed with HTTP ${res.status}`);
      }

      if (data.ocrSyncWarning) {
        setWarning(data.ocrSyncWarning);
      }
      onUpdated(data.payment);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record verdict."
      );
    } finally {
      setSubmittingVerdict(null);
    }
  }

  return (
    <section
      aria-labelledby="inspector-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="inspector-heading"
            className="text-lg font-semibold text-slate-900"
          >
            Order #{payment.orderId}
          </h2>
          <p className="mt-0.5 font-mono text-xs text-slate-500">
            Payment ID: {payment.id} · {payment.merchantName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={payment.paymentLink}
            label="Copy Link"
            ariaLabel={`Copy payment link for ${payment.orderId}`}
          />
          <a
            href={payment.paymentLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-100"
          >
            <span>Open Portal</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-slate-500">Total Due</dt>
          <dd className="mt-0.5 font-semibold text-slate-900">
            {payment.currency} {Number(payment.amount).toLocaleString("en-US", { minimumFractionDigits: 2 })}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Target Bank</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {payment.bankName}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Target Account</dt>
          <dd className="mt-0.5 font-mono text-slate-900">
            {payment.accountNumber}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Status</dt>
          <dd className="mt-0.5 font-semibold text-slate-900">
            {payment.status}
          </dd>
        </div>
      </dl>

      {!receipt ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center">
          <p className="text-sm font-medium text-slate-700">
            Awaiting customer receipt upload
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Open the generated payment link above to test State 1 slip upload
            and OCR verification.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
            <div className="md:col-span-2">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                <a
                  href={receipt.imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Image
                    src={receipt.imageUrl}
                    alt={`Uploaded payment slip for order ${payment.orderId}`}
                    width={600}
                    height={800}
                    unoptimized
                    className="max-h-80 w-full object-contain bg-white"
                  />
                </a>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {receipt.sourceFileName ?? "receipt.png"}
                </span>
                {receipt.wasPdfConverted && (
                  <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    PDF → PNG
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4 md:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  OCR & Forensic Analysis
                </h3>
                <div className="flex items-center gap-2">
                  <RiskBadge
                    level={receipt.riskLevel}
                    score={receipt.riskScore}
                  />
                  {receipt.recommendation && (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {receipt.recommendation}
                    </span>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-3.5 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Detected Bank</dt>
                  <dd className="font-medium text-slate-900">
                    {receipt.detectedBank ?? "Unknown"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Extracted Amount</dt>
                  <dd className="font-mono font-semibold text-slate-900">
                    {receipt.extractedAmount
                      ? `${payment.currency} ${receipt.extractedAmount}`
                      : "Not detected"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Reference No</dt>
                  <dd className="font-mono text-slate-900 break-all">
                    {receipt.extractedReference ?? "Not detected"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Slip Date/Time</dt>
                  <dd className="font-mono text-slate-900">
                    {receipt.extractedDatetime ?? "Not detected"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Beneficiary A/C</dt>
                  <dd className="font-mono text-slate-900">
                    {receipt.extractedAccount ?? "Not detected"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Slip Status</dt>
                  <dd className="font-medium text-slate-900 capitalize">
                    {receipt.extractedStatus ?? "unknown"}
                  </dd>
                </div>
              </dl>

              {buyerTrustRaw && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    buyerTrustRaw.low_trust_warning
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="font-semibold">
                    Buyer Trust Score ({buyerTrustRaw.phone}):{" "}
                    {buyerTrustRaw.trust_score}/100
                  </span>{" "}
                  · Verified: {buyerTrustRaw.verified_count ?? 0} · Flagged:{" "}
                  {buyerTrustRaw.flagged_count ?? 0}
                  {buyerTrustRaw.warning_banner && (
                    <p className="mt-1 font-medium text-amber-900">
                      {buyerTrustRaw.warning_banner}
                    </p>
                  )}
                </div>
              )}

              {receipt.signals.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Verification Signals
                  </h4>
                  <ul className="space-y-1.5">
                    {receipt.signals.map((sig, idx) => (
                      <li
                        key={`${sig.code}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-800">
                            {sig.code}
                          </span>
                          <p className="text-slate-600">{sig.detail}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 font-mono font-semibold ${
                            sig.weight >= 0.5
                              ? "bg-rose-100 text-rose-700"
                              : sig.weight > 0
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {sig.weight.toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Merchant Verdict & Dispatch Details
              </h3>
              <span className="text-xs text-slate-500">
                Current Verdict:{" "}
                <strong className="font-semibold text-slate-800">
                  {receipt.verdict}
                </strong>
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                {error}
              </div>
            )}
            {warning && (
              <output
                className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{warning}</span>
              </output>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inspector-courier"
                  className="text-xs font-medium text-slate-700"
                >
                  Courier Name (shown on State 3)
                </label>
                <input
                  id="inspector-courier"
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  className="field-control min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inspector-tracking"
                  className="text-xs font-medium text-slate-700"
                >
                  Tracking Number (optional)
                </label>
                <input
                  id="inspector-tracking"
                  type="text"
                  placeholder="Awaiting assignment"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="field-control min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submittingVerdict !== null}
                onClick={() => handleVerdict("approved")}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submittingVerdict === "approved"
                    ? "Saving..."
                    : payment.status === "VERIFIED"
                      ? "Update Delivery Info"
                      : "Approve Payment"}
                </span>
              </button>

              <button
                type="button"
                disabled={submittingVerdict !== null}
                onClick={() => handleVerdict("rejected_fraud")}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submittingVerdict === "rejected_fraud"
                    ? "Rejecting..."
                    : "Reject as Fraud"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

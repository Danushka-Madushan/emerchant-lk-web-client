"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ExternalLink, Eye } from "lucide-react";
import type { PaymentDTO } from "@/lib/payments";
import { CopyButton } from "./CopyButton";
import { PaymentForm } from "./PaymentForm";
import { ReceiptInspector } from "./ReceiptInspector";

interface MerchantDashboardProps {
  initialPayments: PaymentDTO[];
}

const STATUS_STYLES: Record<PaymentDTO["status"], string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-800",
  PROCESSING: "border-blue-200 bg-blue-50 text-blue-700",
  VERIFIED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REJECTED: "border-rose-200 bg-rose-50 text-rose-700",
};

export function MerchantDashboard({ initialPayments }: MerchantDashboardProps) {
  const [payments, setPayments] = useState<PaymentDTO[]>(initialPayments);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialPayments[0]?.id ?? null
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshPayments = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/payments", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { payments?: PaymentDTO[] };
      if (Array.isArray(data.payments)) {
        setPayments(data.payments);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const onFocus = () => {
      void refreshPayments();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshPayments]);

  function handleCreated(payment: PaymentDTO) {
    setPayments((prev) => [payment, ...prev]);
    setSelectedId(payment.id);
  }

  function handleUpdated(updated: PaymentDTO) {
    setPayments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setSelectedId(updated.id);
  }

  const selectedPayment =
    payments.find((p) => p.id === selectedId) ?? payments[0] ?? null;

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
      <div className="xl:col-span-5">
        <PaymentForm onCreated={handleCreated} />
      </div>

      <div className="space-y-8 xl:col-span-7">
        <section
          aria-labelledby="payments-table-caption"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Payments & Submissions
              </h2>
              <p className="text-sm text-slate-600">
                Saved in Supabase PostgreSQL via Prisma ORM.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshPayments()}
              disabled={isRefreshing}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>

          {payments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center text-sm text-slate-600">
              No payments yet. Create your first payment on the left to generate
              a receipt upload link.
            </div>
          ) : (
            <section
              aria-labelledby="payments-table-caption"
              className="table-wrapper rounded-xl border border-slate-200"
            >
              <table className="payments-table text-left text-sm">
                <caption
                  id="payments-table-caption"
                  className="visually-hidden"
                >
                  Recent merchant bank transfer payments and receipt status
                </caption>
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">
                      Order
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">
                      Amount
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">
                      OCR Risk
                    </th>
                    <th scope="col" className="border-b border-slate-200 px-4 py-3">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {payments.map((payment) => {
                    const isSelected = selectedPayment?.id === payment.id;
                    const risk = payment.latestReceipt?.riskScore ?? null;
                    return (
                      <tr
                        key={payment.id}
                        className={
                          isSelected ? "bg-blue-50/50" : "hover:bg-slate-50/70"
                        }
                      >
                        <th
                          scope="row"
                          className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap"
                        >
                          <div className="font-semibold">#{payment.orderId}</div>
                          <div className="font-mono text-xs font-normal text-slate-500">
                            {payment.id}
                          </div>
                        </th>
                        <td
                          data-label="Amount"
                          className="px-4 py-3 font-mono text-slate-900 whitespace-nowrap"
                        >
                          {payment.currency}{" "}
                          {Number(payment.amount).toLocaleString("en-US", {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td data-label="Status" className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[payment.status]}`}
                          >
                            {payment.status}
                          </span>
                        </td>
                        <td data-label="OCR Risk" className="px-4 py-3 whitespace-nowrap">
                          {risk !== null ? (
                            <span className="font-mono text-xs font-semibold text-slate-800">
                              {risk}/100 ({payment.latestReceipt?.riskLevel})
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td data-label="Actions" className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedId(payment.id)}
                              className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                isSelected
                                  ? "border-blue-600 bg-blue-600 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Inspect</span>
                            </button>
                            <CopyButton
                              text={payment.paymentLink}
                              label="Link"
                              ariaLabel={`Copy payment link for order ${payment.orderId}`}
                              className="min-h-8! px-2.5! py-1! text-xs!"
                            />
                            <a
                              href={payment.paymentLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open receipt portal for order ${payment.orderId}`}
                              className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-2 text-slate-600 hover:bg-slate-50"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}
        </section>

        <ReceiptInspector
          key={selectedPayment?.id ?? "empty"}
          payment={selectedPayment}
          onUpdated={handleUpdated}
        />
      </div>
    </div>
  );
}

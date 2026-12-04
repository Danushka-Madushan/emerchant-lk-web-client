"use client";

import { useId, useRef, useState } from "react";
import { ExternalLink, Plus, Trash2, Sparkles, CheckCircle2 } from "lucide-react";
import type { OrderItemDTO, PaymentDTO } from "@/lib/payments";
import { CopyButton } from "./CopyButton";

const BANK_PRESETS = [
  { name: "Commercial Bank", account: "800 1234 567" },
  { name: "Sampath Bank", account: "1001 5432 8890" },
  { name: "Bank of Ceylon", account: "0078 4412 9012" },
  { name: "Hatton National Bank", account: "0040 2019 5511" },
  { name: "FriMi (Nations Trust Bank)", account: "1009 8821 4430" },
] as const;

interface ItemDraft {
  name: string;
  quantityText: string;
  unitPriceText: string;
}

interface PaymentFormProps {
  onCreated: (payment: PaymentDTO) => void;
}

function generateOrderId(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${num}`;
}

export function PaymentForm({ onCreated }: PaymentFormProps) {
  const formId = useId();
  const announcerRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [merchantName, setMerchantName] = useState("Lanka Living");
  const [orderId, setOrderId] = useState("ORD-8921");
  const [amount, setAmount] = useState("4500.00");
  const [bankName, setBankName] = useState("Commercial Bank");
  const [accountNumber, setAccountNumber] = useState("800 1234 567");
  const [buyerPhone, setBuyerPhone] = useState("+94771234567");
  const [stockHoldMinutes, setStockHoldMinutes] = useState("15");
  const [items, setItems] = useState<ItemDraft[]>([
    {
      name: "Handwoven Cotton Cushion Cover",
      quantityText: "1",
      unitPriceText: "2500.00",
    },
    { name: "Ceramic Vase Set", quantityText: "1", unitPriceText: "2000.00" },
  ]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdPayment, setCreatedPayment] = useState<PaymentDTO | null>(null);

  function announce(message: string) {
    if (!announcerRef.current) return;
    announcerRef.current.textContent = "";
    requestAnimationFrame(() => {
      if (announcerRef.current) {
        announcerRef.current.textContent = message;
      }
    });
  }

  function syncFieldValidity(
    control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
    shouldAnnounce = false
  ) {
    const isInvalid = control.matches(":user-invalid") || !control.validity.valid;
    const key = control.name;
    if (key) {
      setFieldErrors((prev) =>
        prev[key] === isInvalid ? prev : { ...prev, [key]: isInvalid }
      );
    }
    if (shouldAnnounce && isInvalid) {
      const errorId = control.dataset.error;
      const errorEl = errorId ? document.getElementById(errorId) : null;
      if (errorEl?.textContent) {
        announce(errorEl.textContent.trim());
      }
    }
  }

  function handleAddItem() {
    setItems((prev) => [
      ...prev,
      { name: "", quantityText: "1", unitPriceText: "0" },
    ]);
  }

  function handleRemoveItem(index: number) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleUpdateItem(index: number, patch: Partial<ItemDraft>) {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function handlePresetBank(name: string) {
    setBankName(name);
    const match = BANK_PRESETS.find((b) => b.name === name);
    if (match) {
      setAccountNumber(match.account);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const form = event.currentTarget;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector<HTMLElement>(":invalid");
      if (firstInvalid) {
        if (
          firstInvalid instanceof HTMLInputElement ||
          firstInvalid instanceof HTMLSelectElement ||
          firstInvalid instanceof HTMLTextAreaElement
        ) {
          syncFieldValidity(firstInvalid, true);
        }
        firstInvalid.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          merchantName,
          amount: Number(amount),
          bankName,
          accountNumber,
          buyerPhone: buyerPhone.trim() || null,
          stockHoldMinutes: Number(stockHoldMinutes) || 15,
          items: items
            .filter((item) => item.name.trim().length > 0)
            .map((item): OrderItemDTO => ({
              name: item.name.trim(),
              quantity: Math.max(1, Math.round(Number(item.quantityText) || 1)),
              unitPrice: Math.max(0, Number(item.unitPriceText) || 0),
            })),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        payment?: PaymentDTO;
        error?: string;
      };

      if (!response.ok || !data.payment) {
        throw new Error(data.error ?? `Failed with HTTP ${response.status}`);
      }

      setCreatedPayment(data.payment);
      onCreated(data.payment);
      announce(`Payment ${data.payment.orderId} created. Payment link is ready.`);
      setOrderId(generateOrderId());
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not create payment.";
      setSubmitError(message);
      announce(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby={`${formId}-heading`}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2
            id={`${formId}-heading`}
            className="text-lg font-semibold text-slate-900"
          >
            1. New Payment
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Create a bank transfer order and generate a customer{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-mono text-slate-800">
              new_payment_link
            </code>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOrderId(generateOrderId())}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          New Order ID
        </button>
      </div>

      <div
        ref={announcerRef}
        aria-live="polite"
        className="visually-hidden"
      />

      {createdPayment && (
        <output
          className="mb-6 block rounded-xl border border-emerald-200 bg-emerald-50/80 p-4"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-emerald-900">
                Payment Created — #{createdPayment.orderId} ({createdPayment.id})
              </p>
              <p className="mt-1 break-all font-mono text-xs text-emerald-800">
                {createdPayment.paymentLink}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <CopyButton
                  text={createdPayment.paymentLink}
                  label="Copy Payment Link"
                  ariaLabel={`Copy payment link for order ${createdPayment.orderId}`}
                />
                <a
                  href={createdPayment.paymentLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                >
                  <span>Open Receipt Portal</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </output>
      )}

      {submitError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {submitError}
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        aria-labelledby={`${formId}-heading`}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${formId}-merchant`}
              className="text-sm font-medium text-slate-800"
            >
              Merchant Name <span aria-hidden="true">*</span>
            </label>
            <input
              id={`${formId}-merchant`}
              name="merchantName"
              type="text"
              required
              maxLength={80}
              value={merchantName}
              onChange={(e) => {
                setMerchantName(e.target.value);
                if (fieldErrors.merchantName) syncFieldValidity(e.target);
              }}
              onBlur={(e) => syncFieldValidity(e.target, true)}
              onInvalid={(e) => syncFieldValidity(e.currentTarget)}
              aria-invalid={fieldErrors.merchantName ? "true" : "false"}
              aria-describedby={
                fieldErrors.merchantName ? `${formId}-merchant-err` : undefined
              }
              data-error={`${formId}-merchant-err`}
              className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-slate-900"
            />
            <span
              id={`${formId}-merchant-err`}
              className="field-error items-center gap-1 text-xs text-rose-600"
            >
              Please enter a merchant name.
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${formId}-orderId`}
              className="text-sm font-medium text-slate-800"
            >
              Order ID <span aria-hidden="true">*</span>
            </label>
            <input
              id={`${formId}-orderId`}
              name="orderId"
              type="text"
              required
              maxLength={64}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={orderId}
              onChange={(e) => {
                setOrderId(e.target.value);
                if (fieldErrors.orderId) syncFieldValidity(e.target);
              }}
              onBlur={(e) => syncFieldValidity(e.target, true)}
              onInvalid={(e) => syncFieldValidity(e.currentTarget)}
              aria-invalid={fieldErrors.orderId ? "true" : "false"}
              aria-describedby={
                fieldErrors.orderId ? `${formId}-orderId-err` : undefined
              }
              data-error={`${formId}-orderId-err`}
              className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-slate-900"
            />
            <span
              id={`${formId}-orderId-err`}
              className="field-error items-center gap-1 text-xs text-rose-600"
            >
              Please enter a unique order ID (e.g. ORD-8921).
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${formId}-amount`}
              className="text-sm font-medium text-slate-800"
            >
              Amount (LKR) <span aria-hidden="true">*</span>
            </label>
            <span id={`${formId}-amount-hint`} className="text-xs text-slate-500">
              Format: 4500.00
            </span>
            <input
              id={`${formId}-amount`}
              name="amount"
              type="text"
              inputMode="decimal"
              required
              pattern="^(?=.*[1-9])\d+(\.\d{1,2})?$"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (fieldErrors.amount) syncFieldValidity(e.target);
              }}
              onBlur={(e) => syncFieldValidity(e.target, true)}
              onInvalid={(e) => syncFieldValidity(e.currentTarget)}
              aria-invalid={fieldErrors.amount ? "true" : "false"}
              aria-describedby={
                fieldErrors.amount
                  ? `${formId}-amount-hint ${formId}-amount-err`
                  : `${formId}-amount-hint`
              }
              data-error={`${formId}-amount-err`}
              className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-slate-900"
            />
            <span
              id={`${formId}-amount-err`}
              className="field-error items-center gap-1 text-xs text-rose-600"
            >
              Enter a positive LKR amount (e.g. 4500.00).
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor={`${formId}-phone`}
              className="text-sm font-medium text-slate-800"
            >
              Buyer Phone (for Trust Score)
            </label>
            <span id={`${formId}-phone-hint`} className="text-xs text-slate-500">
              Sri Lanka format: +94771234567
            </span>
            <input
              id={`${formId}-phone`}
              name="buyerPhone"
              type="tel"
              autoComplete="tel"
              maxLength={32}
              value={buyerPhone}
              onChange={(e) => setBuyerPhone(e.target.value)}
              aria-describedby={`${formId}-phone-hint`}
              className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3.5 py-2 font-mono text-slate-900"
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <legend className="px-1.5 text-sm font-medium text-slate-800">
            Merchant Receiving Bank Details
          </legend>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {BANK_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => handlePresetBank(preset.name)}
                className={`min-h-8 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  bankName === preset.name
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1 sm:col-span-1">
              <label
                htmlFor={`${formId}-bank`}
                className="text-xs font-medium text-slate-700"
              >
                Bank Name <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${formId}-bank`}
                name="bankName"
                type="text"
                required
                maxLength={80}
                value={bankName}
                onChange={(e) => {
                  setBankName(e.target.value);
                  if (fieldErrors.bankName) syncFieldValidity(e.target);
                }}
                onBlur={(e) => syncFieldValidity(e.target, true)}
                onInvalid={(e) => syncFieldValidity(e.currentTarget)}
                aria-invalid={fieldErrors.bankName ? "true" : "false"}
                aria-describedby={
                  fieldErrors.bankName ? `${formId}-bank-err` : undefined
                }
                data-error={`${formId}-bank-err`}
                className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
              <span
                id={`${formId}-bank-err`}
                className="field-error text-xs text-rose-600"
              >
                Bank name is required.
              </span>
            </div>

            <div className="flex flex-col gap-1 sm:col-span-1">
              <label
                htmlFor={`${formId}-account`}
                className="text-xs font-medium text-slate-700"
              >
                Account Number <span aria-hidden="true">*</span>
              </label>
              <input
                id={`${formId}-account`}
                name="accountNumber"
                type="text"
                required
                maxLength={40}
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value);
                  if (fieldErrors.accountNumber) syncFieldValidity(e.target);
                }}
                onBlur={(e) => syncFieldValidity(e.target, true)}
                onInvalid={(e) => syncFieldValidity(e.currentTarget)}
                aria-invalid={fieldErrors.accountNumber ? "true" : "false"}
                aria-describedby={
                  fieldErrors.accountNumber ? `${formId}-account-err` : undefined
                }
                data-error={`${formId}-account-err`}
                className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
              />
              <span
                id={`${formId}-account-err`}
                className="field-error text-xs text-rose-600"
              >
                Account number is required.
              </span>
            </div>

            <div className="flex flex-col gap-1 sm:col-span-1">
              <label
                htmlFor={`${formId}-hold`}
                className="text-xs font-medium text-slate-700"
              >
                Stock Hold (Minutes)
              </label>
              <input
                id={`${formId}-hold`}
                name="stockHoldMinutes"
                type="text"
                inputMode="numeric"
                pattern="^[1-9]\d*$"
                value={stockHoldMinutes}
                onChange={(e) => setStockHoldMinutes(e.target.value)}
                className="field-control min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-slate-200 p-4">
          <legend className="px-1.5 text-sm font-medium text-slate-800">
            Order Items (Optional)
          </legend>
          <div className="mt-2 space-y-2.5">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-end gap-2"
              >
                <div className="col-span-6 flex flex-col gap-1">
                  <label
                    htmlFor={`${formId}-item-name-${idx}`}
                    className="text-xs text-slate-600"
                  >
                    Item Name
                  </label>
                  <input
                    id={`${formId}-item-name-${idx}`}
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      handleUpdateItem(idx, { name: e.target.value })
                    }
                    className="field-control min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1">
                  <label
                    htmlFor={`${formId}-item-qty-${idx}`}
                    className="text-xs text-slate-600"
                  >
                    Qty
                  </label>
                  <input
                    id={`${formId}-item-qty-${idx}`}
                    type="text"
                    inputMode="numeric"
                    value={item.quantityText}
                    onChange={(e) =>
                      handleUpdateItem(idx, {
                        quantityText: e.target.value,
                      })
                    }
                    className="field-control min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="col-span-3 flex flex-col gap-1">
                  <label
                    htmlFor={`${formId}-item-price-${idx}`}
                    className="text-xs text-slate-600"
                  >
                    Price (LKR)
                  </label>
                  <input
                    id={`${formId}-item-price-${idx}`}
                    type="text"
                    inputMode="decimal"
                    value={item.unitPriceText}
                    onChange={(e) =>
                      handleUpdateItem(idx, {
                        unitPriceText: e.target.value,
                      })
                    }
                    className="field-control min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    aria-label={`Remove item ${idx + 1}`}
                    className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Item
            </button>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-base font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? "Creating Payment Link..." : "Create Payment & Generate Link"}
        </button>
      </form>
    </section>
  );
}

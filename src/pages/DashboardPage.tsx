import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  clearMerchantToken,
  createInventoryItem,
  createPayment,
  deleteInventoryItem,
  getMe,
  getMerchantToken,
  listInventory,
  listPayments,
  submitVerdict,
  updateInventoryItem,
  type InventoryItemDTO,
  type MerchantProfileDTO,
  type PaymentDTO,
} from "../lib/api";

export function DashboardPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"payments" | "inventory">("payments");
  const [profile, setProfile] = useState<MerchantProfileDTO | null>(null);
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [inventory, setInventory] = useState<InventoryItemDTO[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<PaymentDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [showNewPayment, setShowNewPayment] = useState(false);
  const [orderId, setOrderId] = useState(() => `ORD-${Math.floor(1000 + Math.random() * 9000)}`);
  const [amount, setAmount] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  const [showNewItem, setShowNewItem] = useState(false);
  const [sku, setSku] = useState("");
  const [itemName, setItemName] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [stockQty, setStockQty] = useState("10");

  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");

  const loadData = useCallback(async () => {
    if (!getMerchantToken()) {
      navigate("/login", { replace: true });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [meRes, payRes, invRes] = await Promise.all([
        getMe(),
        listPayments(),
        listInventory(),
      ]);
      setProfile(meRes.user);
      setPayments(payRes.payments);
      setInventory(invRes.items);
      if (meRes.user.merchant) {
        setBankName((prev) => prev || meRes.user.merchant!.bankName);
        setAccountNumber((prev) => prev || meRes.user.merchant!.accountNumber);
      }
      setSelectedPayment((prev) =>
        prev
          ? payRes.payments.find((p) => p.id === prev.id) ?? payRes.payments[0] ?? null
          : payRes.payments[0] ?? null
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard.";
      if (msg.toLowerCase().includes("token") || msg.toLowerCase().includes("auth")) {
        clearMerchantToken();
        navigate("/login", { replace: true });
        return;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreatePayment(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await createPayment({
        orderId,
        amount: Number(amount),
        bankName,
        accountNumber,
        buyerPhone: buyerPhone || undefined,
      });
      setShowNewPayment(false);
      setOrderId(`ORD-${Math.floor(1000 + Math.random() * 9000)}`);
      setAmount("");
      setBuyerPhone("");
      setSelectedPayment(res.payment);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create payment link.");
    }
  }

  async function handleVerdict(verdict: "approved" | "rejected_fraud") {
    if (!selectedPayment) return;
    try {
      const res = await submitVerdict(selectedPayment.id, {
        verdict,
        courierName: courierName || undefined,
        trackingNumber: trackingNumber || undefined,
      });
      setSelectedPayment(res.payment);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit verdict.");
    }
  }

  async function handleCreateInventory(e: FormEvent) {
    e.preventDefault();
    try {
      await createInventoryItem({
        sku,
        name: itemName,
        unitPrice: Number(unitPrice),
        stockQuantity: Number(stockQty),
      });
      setShowNewItem(false);
      setSku("");
      setItemName("");
      setUnitPrice("");
      setStockQty("10");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add inventory item.");
    }
  }

  function copyLink(id: string, link: string) {
    void navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0A2540]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-lg font-bold">
              {profile?.merchant?.businessName ?? "Merchant Dashboard"}
            </h1>
            <p className="text-xs text-[#697386]">{profile?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void loadData()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-3 text-xs font-semibold text-[#425466] hover:bg-[#F8FAFC]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button
              onClick={() =>
                tab === "payments" ? setShowNewPayment(true) : setShowNewItem(true)
              }
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              {tab === "payments" ? "New Payment Link" : "Add Inventory Item"}
            </button>
            <button
              onClick={() => {
                clearMerchantToken();
                navigate("/login", { replace: true });
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-3 text-xs font-semibold text-[#425466] hover:bg-[#F8FAFC]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-6xl gap-6 px-4 sm:px-6">
          <button
            onClick={() => setTab("payments")}
            className={`border-b-2 py-2.5 text-sm font-semibold transition ${
              tab === "payments"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent text-[#697386] hover:text-[#0A2540]"
            }`}
          >
            Payment Links ({payments.length})
          </button>
          <button
            onClick={() => setTab("inventory")}
            className={`border-b-2 py-2.5 text-sm font-semibold transition ${
              tab === "inventory"
                ? "border-[#2563EB] text-[#2563EB]"
                : "border-transparent text-[#697386] hover:text-[#0A2540]"
            }`}
          >
            Inventory ({inventory.length})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#DC2626]">
            {error}
          </div>
        )}

        {tab === "payments" ? (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-3 lg:col-span-3">
              {payments.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#697386]">
                  No payment links yet. Create one to share with a buyer.
                </div>
              ) : (
                payments.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPayment(p)}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      selectedPayment?.id === p.id
                        ? "border-[#2563EB] bg-[#EFF6FF]/40"
                        : "border-[#E2E8F0] bg-white hover:border-[#DCE5F2]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold">{p.orderId}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              p.status === "VERIFIED"
                                ? "bg-[#ECFDF5] text-[#059669]"
                                : p.status === "REJECTED"
                                  ? "bg-[#FEF2F2] text-[#DC2626]"
                                  : p.status === "PROCESSING"
                                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                    : "bg-[#FFFBEB] text-[#D97706]"
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <p className="tabular-nums mt-1 text-lg font-bold">
                          {p.currency}{" "}
                          {Number(p.amount).toLocaleString("en-LK", {
                            minimumFractionDigits: 2,
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => copyLink(p.id, p.paymentLink)}
                          className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#DCE5F2] bg-white px-2.5 text-xs font-semibold text-[#425466]"
                        >
                          {copiedId === p.id ? (
                            <Check className="h-3.5 w-3.5 text-[#059669]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedId === p.id ? "Copied" : "Copy Link"}
                        </button>
                        <a
                          href={p.paymentLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE5F2] bg-white text-[#425466]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-2">
              {selectedPayment ? (
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                  <h2 className="text-base font-bold">Receipt Inspector</h2>
                  <p className="font-mono text-xs text-[#697386]">{selectedPayment.orderId}</p>

                  {selectedPayment.latestReceipt ? (
                    <div className="mt-4 space-y-4">
                      <img
                        src={
                          selectedPayment.latestReceipt.imageDisplayUrl ||
                          selectedPayment.latestReceipt.imageUrl
                        }
                        alt="Uploaded receipt"
                        className="max-h-72 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] object-contain"
                      />
                      <div className="space-y-1 rounded-xl border border-[#DCE5F2] bg-[#EFF6FF] p-3 text-xs">
                        <p>
                          <strong>Detected Bank:</strong>{" "}
                          {selectedPayment.latestReceipt.detectedBank ?? "Unknown"}
                        </p>
                        <p className="tabular-nums">
                          <strong>Extracted Amount:</strong>{" "}
                          {selectedPayment.latestReceipt.extractedAmount ?? "—"}
                        </p>
                        <p className="font-mono">
                          <strong>Reference:</strong>{" "}
                          {selectedPayment.latestReceipt.extractedReference ?? "—"}
                        </p>
                        <p className="tabular-nums">
                          <strong>Risk Score:</strong>{" "}
                          {selectedPayment.latestReceipt.riskScore ?? "—"} (
                          {selectedPayment.latestReceipt.riskLevel ?? "N/A"})
                        </p>
                      </div>

                      {selectedPayment.latestReceipt.signals.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-1 text-xs font-semibold text-[#425466]">
                            <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" />
                            Forensic Signals
                          </p>
                          {selectedPayment.latestReceipt.signals.map((sig, i) => (
                            <div
                              key={i}
                              className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#425466]"
                            >
                              <span className="font-mono font-semibold text-[#0A2540]">
                                {sig.code}
                              </span>
                              : {sig.detail}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                        <input
                          placeholder="Courier Name (optional)"
                          value={courierName}
                          onChange={(e) => setCourierName(e.target.value)}
                          className="h-10 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-sm"
                        />
                        <input
                          placeholder="Tracking Number (optional)"
                          value={trackingNumber}
                          onChange={(e) => setTrackingNumber(e.target.value)}
                          className="h-10 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 font-mono text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => void handleVerdict("approved")}
                            className="h-11 rounded-xl bg-[#059669] text-xs font-semibold text-white hover:bg-[#047857]"
                          >
                            Approve Slip
                          </button>
                          <button
                            onClick={() => void handleVerdict("rejected_fraud")}
                            className="h-11 rounded-xl bg-[#DC2626] text-xs font-semibold text-white hover:bg-[#B91C1C]"
                          >
                            Reject (Fraud)
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-[#697386]">
                      Waiting for buyer to upload a bank slip.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
            {inventory.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#697386]">
                <Package className="mx-auto mb-2 h-8 w-8 text-[#94A3B8]" />
                No inventory items yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] text-xs text-[#697386]">
                    <tr>
                      <th className="py-2 pr-4">SKU</th>
                      <th className="py-2 pr-4">Item</th>
                      <th className="py-2 pr-4">Unit Price (LKR)</th>
                      <th className="py-2 pr-4">Stock</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {inventory.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-4 font-mono text-xs">{item.sku}</td>
                        <td className="py-3 pr-4 font-semibold">{item.name}</td>
                        <td className="tabular-nums py-3 pr-4">{item.unitPrice}</td>
                        <td className="tabular-nums py-3 pr-4">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() =>
                                void updateInventoryItem(item.id, {
                                  stockQuantity: Math.max(0, item.stockQuantity - 1),
                                }).then(loadData)
                              }
                              className="h-7 w-7 rounded-lg border border-[#DCE5F2] text-xs font-bold"
                            >
                              -
                            </button>
                            <span className="w-8 text-center">{item.stockQuantity}</span>
                            <button
                              onClick={() =>
                                void updateInventoryItem(item.id, {
                                  stockQuantity: item.stockQuantity + 1,
                                }).then(loadData)
                              }
                              className="h-7 w-7 rounded-lg border border-[#DCE5F2] text-xs font-bold"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => void deleteInventoryItem(item.id).then(loadData)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#DC2626] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {showNewPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Create Payment Link</h2>
              <button onClick={() => setShowNewPayment(false)} className="p-1 text-[#697386]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePayment} className="mt-4 space-y-3">
              <input
                required
                placeholder="Order ID"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 font-mono text-base"
              />
              <input
                type="number"
                step="0.01"
                required
                placeholder="Amount (LKR)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
              />
              <input
                placeholder="Buyer Phone (+94...)"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Bank Name"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
                />
                <input
                  required
                  placeholder="Account Number"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 font-mono text-base"
                />
              </div>
              <button
                type="submit"
                className="h-12 w-full rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Generate Payment Link
              </button>
            </form>
          </div>
        </div>
      )}

      {showNewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2540]/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Add Inventory Item</h2>
              <button onClick={() => setShowNewItem(false)} className="p-1 text-[#697386]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInventory} className="mt-4 space-y-3">
              <input
                required
                placeholder="SKU (e.g. LK-TEE-01)"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 font-mono text-base"
              />
              <input
                required
                placeholder="Product Name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Unit Price (LKR)"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
                />
                <input
                  type="number"
                  required
                  placeholder="Stock Qty"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#DCE5F2] bg-[#F8FAFC] px-3 text-base"
                />
              </div>
              <button
                type="submit"
                className="h-12 w-full rounded-xl bg-[#2563EB] text-sm font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Save Item
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

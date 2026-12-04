import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePayment, type PaymentDTO } from "@/lib/payments";
import { MerchantDashboard } from "./components/MerchantDashboard";

async function MerchantDashboardLoader() {
  await connection();
  let initialPayments: PaymentDTO[] = [];
  let loadError: string | null = null;

  try {
    const rows = await prisma.payment.findMany({
      include: {
        receipts: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    initialPayments = rows.map(serializePayment);
  } catch (err) {
    console.error("Failed to load initial payments:", err);
    loadError =
      "Could not connect to PostgreSQL right now. Check DATABASE_URL in .env.local.";
  }

  return (
    <>
      {loadError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {loadError}
        </div>
      )}
      <MerchantDashboard initialPayments={initialPayments} />
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-12" aria-hidden="true">
      <div className="h-130 rounded-2xl border border-slate-200 bg-white/80 animate-pulse xl:col-span-5" />
      <div className="h-130 rounded-2xl border border-slate-200 bg-white/80 animate-pulse xl:col-span-7" />
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              eMerchantLK — Merchant Web
            </h1>
            <p className="text-sm text-slate-600">
              Payment creation, receipt verification &amp; Supabase persistence
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              portal.emerchant.lk
            </span>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-blue-700">
              Prisma + Supabase PostgreSQL
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Suspense fallback={<DashboardSkeleton />}>
          <MerchantDashboardLoader />
        </Suspense>
      </main>
    </div>
  );
}

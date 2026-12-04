import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildPaymentLink,
  serializePayment,
  type OrderItemDTO,
} from "@/lib/payments";

interface CreatePaymentBody {
  orderId?: unknown;
  merchantName?: unknown;
  amount?: unknown;
  currency?: unknown;
  bankName?: unknown;
  accountNumber?: unknown;
  accountHolder?: unknown;
  buyerPhone?: unknown;
  stockHoldMinutes?: unknown;
  courierName?: unknown;
  items?: unknown;
}

function sanitizeItems(raw: unknown): OrderItemDTO[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: OrderItemDTO[] = [];
  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    if (!name) continue;
    const quantity = Math.max(1, Math.min(999, Math.round(Number(obj.quantity ?? 1) || 1)));
    const unitPrice = Math.max(0, Number(obj.unitPrice ?? 0) || 0);
    cleaned.push({ name: name.slice(0, 120), quantity, unitPrice });
  }
  return cleaned.slice(0, 50);
}

export async function GET() {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        receipts: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      payments: payments.map(serializePayment),
    });
  } catch (err) {
    console.error("GET /api/payments error:", err);
    return NextResponse.json(
      { error: "Failed to fetch payments from database." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let body: CreatePaymentBody;
  try {
    body = (await request.json()) as CreatePaymentBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  const merchantName =
    typeof body.merchantName === "string" && body.merchantName.trim()
      ? body.merchantName.trim()
      : "Lanka Living";
  const bankName = typeof body.bankName === "string" ? body.bankName.trim() : "";
  const accountNumber =
    typeof body.accountNumber === "string" ? body.accountNumber.trim() : "";
  const accountHolder =
    typeof body.accountHolder === "string" && body.accountHolder.trim()
      ? body.accountHolder.trim()
      : null;
  const buyerPhone =
    typeof body.buyerPhone === "string" && body.buyerPhone.trim()
      ? body.buyerPhone.trim()
      : null;
  const courierName =
    typeof body.courierName === "string" && body.courierName.trim()
      ? body.courierName.trim()
      : null;
  const currency =
    typeof body.currency === "string" && body.currency.trim()
      ? body.currency.trim().toUpperCase().slice(0, 8)
      : "LKR";

  const amountNum = Number(body.amount);
  if (!orderId || orderId.length > 64) {
    return NextResponse.json(
      { error: "Order ID is required (1–64 characters)." },
      { status: 400 }
    );
  }
  if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 999_999_999) {
    return NextResponse.json(
      { error: "Amount must be a positive number." },
      { status: 400 }
    );
  }
  if (!bankName || bankName.length > 80) {
    return NextResponse.json(
      { error: "Bank name is required." },
      { status: 400 }
    );
  }
  if (!accountNumber || accountNumber.length > 40) {
    return NextResponse.json(
      { error: "Account number is required." },
      { status: 400 }
    );
  }

  const holdRaw = Number(body.stockHoldMinutes ?? 15);
  const stockHoldMinutes = Number.isFinite(holdRaw)
    ? Math.max(1, Math.min(1440, Math.round(holdRaw)))
    : 15;
  const stockHoldExpiresAt = new Date(
    Date.now() + stockHoldMinutes * 60 * 1000
  );

  const items = sanitizeItems(body.items);
  const paymentId = `pay_${randomBytes(6).toString("hex")}`;
  const paymentLink = buildPaymentLink(paymentId);

  try {
    const created = await prisma.payment.create({
      data: {
        id: paymentId,
        orderId,
        merchantName: merchantName.slice(0, 80),
        amount: new Prisma.Decimal(amountNum.toFixed(2)),
        currency,
        bankName: bankName.slice(0, 80),
        accountNumber: accountNumber.slice(0, 40),
        accountHolder: accountHolder ? accountHolder.slice(0, 80) : null,
        buyerPhone: buyerPhone ? buyerPhone.slice(0, 32) : null,
        items: items.length > 0 ? (items as unknown as Prisma.InputJsonValue) : undefined,
        stockHoldMinutes,
        stockHoldExpiresAt,
        courierName: courierName ? courierName.slice(0, 80) : "Local Express",
        status: "PENDING",
        paymentLink,
      },
      include: {
        receipts: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    const serialized = serializePayment(created);
    return NextResponse.json(
      {
        payment: serialized,
        paymentId: serialized.id,
        new_payment_link: serialized.paymentLink,
      },
      { status: 201 }
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: `Order ID "${orderId}" already exists.` },
        { status: 409 }
      );
    }
    console.error("POST /api/payments error:", err);
    return NextResponse.json(
      { error: "Failed to save payment in database." },
      { status: 500 }
    );
  }
}

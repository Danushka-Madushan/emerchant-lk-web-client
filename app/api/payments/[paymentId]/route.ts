import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePayment } from "@/lib/payments";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  const { paymentId } = await params;
  const trimmed = decodeURIComponent(paymentId).trim();

  if (!trimmed) {
    return NextResponse.json(
      { error: "Payment ID is required." },
      { status: 400 }
    );
  }

  try {
    const payment = await prisma.payment.findFirst({
      where: {
        OR: [{ id: trimmed }, { orderId: trimmed }],
      },
      include: {
        receipts: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: `Payment "${trimmed}" was not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      payment: serializePayment(payment),
    });
  } catch (err) {
    console.error("GET /api/payments/[paymentId] error:", err);
    return NextResponse.json(
      { error: "Failed to load payment details." },
      { status: 500 }
    );
  }
}

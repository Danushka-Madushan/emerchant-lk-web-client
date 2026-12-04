import { NextResponse, type NextRequest } from "next/server";
import { getOcrApiBaseUrl } from "@/app/constant/config";
import { prisma } from "@/lib/prisma";
import { serializePayment } from "@/lib/payments";

interface VerdictBody {
  verdict?: unknown;
  courierName?: unknown;
  trackingNumber?: unknown;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  const { paymentId } = await params;
  const trimmedId = decodeURIComponent(paymentId).trim();

  let body: VerdictBody;
  try {
    body = (await request.json()) as VerdictBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const verdict = body.verdict;
  if (verdict !== "approved" && verdict !== "rejected_fraud") {
    return NextResponse.json(
      { error: 'verdict must be "approved" or "rejected_fraud".' },
      { status: 400 }
    );
  }

  const courierName =
    typeof body.courierName === "string" && body.courierName.trim()
      ? body.courierName.trim().slice(0, 80)
      : undefined;
  const trackingNumber =
    typeof body.trackingNumber === "string" && body.trackingNumber.trim()
      ? body.trackingNumber.trim().slice(0, 80)
      : undefined;

  try {
    const payment = await prisma.payment.findFirst({
      where: {
        OR: [{ id: trimmedId }, { orderId: trimmedId }],
      },
      include: {
        receipts: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: `Payment "${trimmedId}" was not found.` },
        { status: 404 }
      );
    }

    const latestReceipt = payment.receipts[0];
    if (!latestReceipt) {
      return NextResponse.json(
        { error: "Cannot record a verdict before a receipt is uploaded." },
        { status: 400 }
      );
    }

    let ocrVerdictResult: unknown = null;
    let ocrSyncWarning: string | null = null;
    const verdictChanged = latestReceipt.verdict !== verdict;

    if (latestReceipt.ocrReceiptId && verdictChanged) {
      try {
        const formBody = new URLSearchParams({ verdict });
        if (payment.buyerPhone) {
          formBody.set("buyer_phone", payment.buyerPhone);
        }

        const ocrResponse = await fetch(
          `${getOcrApiBaseUrl()}/receipts/${encodeURIComponent(latestReceipt.ocrReceiptId)}/verdict`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "application/json",
            },
            body: formBody.toString(),
          }
        );

        if (ocrResponse.ok) {
          ocrVerdictResult = await ocrResponse.json().catch(() => null);
        } else {
          const detail = await ocrResponse.text().catch(() => "");
          ocrSyncWarning = `OCR API verdict returned HTTP ${ocrResponse.status}${detail ? `: ${detail}` : ""}`;
        }
      } catch (err) {
        ocrSyncWarning =
          err instanceof Error
            ? `Could not reach OCR API for verdict sync: ${err.message}`
            : "Could not reach OCR API for verdict sync.";
      }
    }

    const nextStatus = verdict === "approved" ? "VERIFIED" : "REJECTED";

    const updated = await prisma.$transaction(async (tx) => {
      await tx.receiptSubmission.update({
        where: { id: latestReceipt.id },
        data: {
          verdict,
          verdictAt: new Date(),
        },
      });

      return tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextStatus,
          ...(courierName !== undefined ? { courierName } : {}),
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
        },
        include: {
          receipts: {
            orderBy: { createdAt: "desc" },
          },
        },
      });
    });

    return NextResponse.json({
      payment: serializePayment(updated),
      ocrVerdictResult,
      ocrSyncWarning,
    });
  } catch (err) {
    console.error("POST /api/payments/[paymentId]/verdict error:", err);
    return NextResponse.json(
      { error: "Failed to update payment verdict." },
      { status: 500 }
    );
  }
}

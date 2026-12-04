import type { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { uploadImageToImgbb } from "@/lib/imgbb";
import { prisma } from "@/lib/prisma";
import { serializePayment } from "@/lib/payments";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

interface OcrFieldValue {
  value?: unknown;
  raw?: unknown;
  confidence?: unknown;
}

interface OcrPayloadShape {
  receipt_id?: unknown;
  risk?: {
    score?: unknown;
    level?: unknown;
    recommendation?: unknown;
  };
  bank?: {
    name?: unknown;
  };
  fields?: {
    amount?: OcrFieldValue | null;
    reference?: OcrFieldValue | null;
    datetime?: OcrFieldValue | null;
    beneficiary_account?: OcrFieldValue | null;
    status?: unknown;
  };
  signals?: unknown;
}

function asStringOrNull(val: unknown): string | null {
  if (typeof val === "string" && val.trim()) return val.trim();
  if (typeof val === "number" && Number.isFinite(val)) return String(val);
  return null;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  const { paymentId } = await params;
  const trimmedId = decodeURIComponent(paymentId).trim();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data payload." },
      { status: 400 }
    );
  }

  const imageEntry = formData.get("image");
  if (!(imageEntry instanceof File) || imageEntry.size === 0) {
    return NextResponse.json(
      { error: "Receipt image file is required." },
      { status: 400 }
    );
  }
  if (imageEntry.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Receipt image exceeds 10 MB limit." },
      { status: 413 }
    );
  }
  const mimeType = imageEntry.type.toLowerCase();
  const hasAllowedExt = /\.(jpe?g|png|webp)$/i.test(imageEntry.name || "");
  if (mimeType ? !ALLOWED_IMAGE_TYPES.has(mimeType) : !hasAllowedExt) {
    return NextResponse.json(
      {
        error: `Unsupported image type "${imageEntry.type || imageEntry.name}". Only JPEG, PNG, or WEBP images can be saved.`,
      },
      { status: 415 }
    );
  }

  let parsedOcr: OcrPayloadShape | null = null;
  const ocrRaw = formData.get("ocrResult");
  if (typeof ocrRaw === "string" && ocrRaw.trim()) {
    try {
      parsedOcr = JSON.parse(ocrRaw) as OcrPayloadShape;
    } catch {
      return NextResponse.json(
        { error: "ocrResult must be valid JSON." },
        { status: 400 }
      );
    }
  }

  const sourceFileName =
    typeof formData.get("sourceFileName") === "string"
      ? String(formData.get("sourceFileName")).slice(0, 180)
      : imageEntry.name;
  const sourceFileType =
    typeof formData.get("sourceFileType") === "string"
      ? String(formData.get("sourceFileType")).slice(0, 80)
      : imageEntry.type;
  const wasPdfConverted = formData.get("wasPdfConverted") === "true";

  try {
    const existing = await prisma.payment.findFirst({
      where: {
        OR: [{ id: trimmedId }, { orderId: trimmedId }],
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: `Payment "${trimmedId}" was not found.` },
        { status: 404 }
      );
    }
    if (existing.status === "VERIFIED") {
      return NextResponse.json(
        { error: "This payment has already been verified." },
        { status: 409 }
      );
    }
    if (existing.status === "PROCESSING") {
      return NextResponse.json(
        {
          error:
            "A payment slip has already been submitted and is awaiting verification.",
        },
        { status: 409 }
      );
    }

    const uploaded = await uploadImageToImgbb(
      imageEntry,
      imageEntry.name || "receipt.png"
    );

    const riskScore =
      typeof parsedOcr?.risk?.score === "number"
        ? parsedOcr.risk.score
        : null;
    const riskLevel = asStringOrNull(parsedOcr?.risk?.level);
    const recommendation = asStringOrNull(parsedOcr?.risk?.recommendation);
    const detectedBank = asStringOrNull(parsedOcr?.bank?.name);
    const extractedAmount = asStringOrNull(parsedOcr?.fields?.amount?.value);
    const extractedReference = asStringOrNull(
      parsedOcr?.fields?.reference?.value
    );
    const extractedDatetime = asStringOrNull(
      parsedOcr?.fields?.datetime?.value
    );
    const extractedAccount = asStringOrNull(
      parsedOcr?.fields?.beneficiary_account?.value
    );
    const extractedStatus = asStringOrNull(parsedOcr?.fields?.status);
    const ocrReceiptId = asStringOrNull(parsedOcr?.receipt_id);
    const signals = Array.isArray(parsedOcr?.signals)
      ? (parsedOcr.signals as Prisma.InputJsonValue)
      : undefined;

    const updatedPayment = await prisma.$transaction(async (tx) => {
      await tx.receiptSubmission.create({
        data: {
          paymentId: existing.id,
          ocrReceiptId,
          imageUrl: uploaded.url,
          imageDisplayUrl: uploaded.thumbUrl ?? uploaded.displayUrl,
          imageDeleteUrl: uploaded.deleteUrl,
          sourceFileName,
          sourceFileType,
          wasPdfConverted,
          riskScore,
          riskLevel,
          recommendation,
          detectedBank,
          extractedAmount,
          extractedReference,
          extractedDatetime,
          extractedAccount,
          extractedStatus,
          signals,
          ocrPayload: parsedOcr
            ? (parsedOcr as unknown as Prisma.InputJsonValue)
            : undefined,
          verdict: "pending",
        },
      });

      return tx.payment.update({
        where: { id: existing.id },
        data: { status: "PROCESSING" },
        include: {
          receipts: {
            orderBy: { createdAt: "desc" },
          },
        },
      });
    });

    return NextResponse.json(
      {
        payment: serializePayment(updatedPayment),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/payments/[paymentId]/receipt error:", err);
    const message =
      err instanceof Error ? err.message : "Failed to save receipt submission.";
    const status = message.includes("IMGBB_API_KEY") ? 500 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}

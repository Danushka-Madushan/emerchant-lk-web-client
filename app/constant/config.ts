export const OCR_API =
  process.env.OCR_API_URL ?? "https://emerchantlk-ocr.up.railway.app";

export const RECEIPT_PORTAL_URL =
  process.env.RECEIPT_PORTAL_URL ?? "http://localhost:5173";

export function getOcrApiBaseUrl(): string {
  return (
    process.env.OCR_API_URL ?? "https://emerchantlk-ocr.up.railway.app"
  ).replace(/\/+$/, "");
}

export function getReceiptPortalBaseUrl(): string {
  return (process.env.RECEIPT_PORTAL_URL ?? "http://localhost:5173").replace(
    /\/+$/,
    ""
  );
}

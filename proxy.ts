import { NextResponse, type NextRequest } from "next/server";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "https://payments.emerchant.lk",
];

function resolveAllowedOrigins(): string[] {
  const raw = process.env.CORS_ALLOWED_ORIGINS;
  if (!raw) return DEFAULT_ORIGINS;
  const parsed = raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ORIGINS;
}

function isLocalDevOrigin(origin: string): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Accept",
  Vary: "Origin",
} as const;

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin") ?? "";
  const allowedOrigins = resolveAllowedOrigins();
  const allowAll = allowedOrigins.includes("*");
  const isAllowedOrigin =
    allowAll ||
    (origin !== "" &&
      (allowedOrigins.includes(origin) || isLocalDevOrigin(origin)));

  const corsOriginHeader = allowAll
    ? "*"
    : isAllowedOrigin
      ? origin
      : null;

  if (request.method === "OPTIONS") {
    const headers = new Headers(CORS_HEADERS);
    if (corsOriginHeader) {
      headers.set("Access-Control-Allow-Origin", corsOriginHeader);
    }
    return new NextResponse(null, { status: 204, headers });
  }

  const response = NextResponse.next();
  if (corsOriginHeader) {
    response.headers.set("Access-Control-Allow-Origin", corsOriginHeader);
  }
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: "/api/:path*",
};

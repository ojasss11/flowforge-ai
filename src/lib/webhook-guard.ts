import { NextResponse } from "next/server";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { redactSecrets } from "@/lib/redact";

export const MAX_WEBHOOK_BODY_BYTES = 128 * 1024;

const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 60;

type WebhookErrorCode =
  | "unauthorized"
  | "not_found"
  | "invalid_payload"
  | "payload_too_large"
  | "rate_limited"
  | "internal_error";

const STATUS: Record<WebhookErrorCode, number> = {
  unauthorized: 401,
  not_found: 404,
  invalid_payload: 400,
  payload_too_large: 413,
  rate_limited: 429,
  internal_error: 500,
};

const MESSAGE: Record<WebhookErrorCode, string> = {
  unauthorized: "Unauthorized",
  not_found: "Not found",
  invalid_payload: "Invalid payload",
  payload_too_large: "Payload too large",
  rate_limited: "Too many requests",
  internal_error: "Request could not be processed",
};

/**
 * Responses are intentionally opaque: callers are unauthenticated third
 * parties, so they never receive stack traces, Prisma errors, or any hint
 * about whether a workflow id exists.
 */
export const webhookError = (
  code: WebhookErrorCode,
  headers?: Record<string, string>,
) =>
  NextResponse.json(
    { success: false, error: MESSAGE[code] },
    { status: STATUS[code], ...(headers ? { headers } : {}) },
  );

export const enforceWebhookRateLimit = (request: Request, scope: string) => {
  const result = rateLimit({
    key: `${scope}:${getClientIp(request)}`,
    limit: REQUESTS_PER_WINDOW,
    windowMs: WINDOW_MS,
  });

  if (result.allowed) {
    return null;
  }

  return webhookError("rate_limited", {
    "retry-after": String(result.retryAfterSeconds),
  });
};

export const readBoundedBody = async (request: Request) => {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(declaredLength) && declaredLength > MAX_WEBHOOK_BODY_BYTES) {
    return null;
  }

  const raw = await request.text();

  if (Buffer.byteLength(raw, "utf8") > MAX_WEBHOOK_BODY_BYTES) {
    return null;
  }

  return raw;
};

export const logWebhookFailure = (scope: string, error: unknown) => {
  const message =
    error instanceof Error ? error.message : "Unknown webhook failure";

  console.error(`${scope} webhook error:`, redactSecrets(message));
};

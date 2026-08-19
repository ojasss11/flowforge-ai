import { createHmac, timingSafeEqual } from "node:crypto";

const getWebhookSecret = () =>
  process.env.WEBHOOK_SECRET || process.env.ENCRYPTION_KEY || "";

export const createWorkflowWebhookToken = (workflowId: string) => {
  const secret = getWebhookSecret();
  if (!secret) {
    throw new Error("WEBHOOK_SECRET or ENCRYPTION_KEY is required");
  }

  return createHmac("sha256", secret).update(workflowId).digest("hex");
};

export const verifyWorkflowWebhookToken = (
  workflowId: string,
  token: string | null,
) => {
  if (!token) {
    return false;
  }

  try {
    const expected = createWorkflowWebhookToken(workflowId);
    const left = Buffer.from(token);
    const right = Buffer.from(expected);

    if (left.length !== right.length) {
      return false;
    }

    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
};

export const getWebhookTokenFromRequest = (request: Request, url: URL) => {
  const headerToken =
    request.headers.get("x-webhook-token") ||
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    null;

  return url.searchParams.get("token") || headerToken;
};

export const verifyStripeSignature = (
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
  toleranceSeconds = 300,
) => {
  if (!signatureHeader) {
    return false;
  }

  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));

  if (!timestamp || signatures.length === 0) {
    return false;
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (Number.isNaN(age) || age > toleranceSeconds) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);

  return signatures.some((signature) => {
    const actual = Buffer.from(signature);
    return (
      actual.length === expectedBuffer.length &&
      timingSafeEqual(actual, expectedBuffer)
    );
  });
};

export const getAppBaseUrl = () =>
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.BETTER_AUTH_URL ||
  "http://localhost:3000";

export const buildWorkflowWebhookUrl = (
  kind: "google-form" | "stripe",
  workflowId: string,
) => {
  const token = createWorkflowWebhookToken(workflowId);
  const base = getAppBaseUrl().replace(/\/$/, "");
  return `${base}/api/webhooks/${kind}?workflowId=${encodeURIComponent(workflowId)}&token=${encodeURIComponent(token)}`;
};

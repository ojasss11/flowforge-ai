/**
 * Defense in depth: provider errors can echo request URLs or auth headers that
 * embed an API key. Execution errors are persisted and shown in the UI, so any
 * secret-shaped substring is masked before it leaves the executor.
 */
const SECRET_PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]{6,}/g,
  /sk-[A-Za-z0-9_-]{12,}/g,
  /AIza[A-Za-z0-9_-]{10,}/g,
  /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  /(["']?(?:api[_-]?key|access[_-]?token|authorization|x-goog-api-key|x-webhook-token)["']?\s*[:=]\s*["']?)([^\s"',&]{6,})/gi,
  /([?&](?:key|token|api_key|access_token)=)([^\s"'&]{6,})/gi,
  /https:\/\/hooks\.slack(?:-gov)?\.com\/services\/[^\s"']+/g,
  /https:\/\/discord(?:app)?\.com\/api\/webhooks\/[^\s"']+/g,
];

const REDACTED = "[redacted]";

export const redactSecrets = (value: string | undefined): string | undefined => {
  if (!value) {
    return value;
  }

  let output = value;

  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match, prefix?: string) =>
      typeof prefix === "string" ? `${prefix}${REDACTED}` : REDACTED,
    );
  }

  const envSecrets = [
    process.env.ENCRYPTION_KEY,
    process.env.WEBHOOK_SECRET,
    process.env.STRIPE_WEBHOOK_SECRET,
    process.env.BETTER_AUTH_SECRET,
    process.env.DATABASE_URL,
  ].filter((secret): secret is string => Boolean(secret && secret.length >= 8));

  for (const secret of envSecrets) {
    output = output.split(secret).join(REDACTED);
  }

  return output;
};

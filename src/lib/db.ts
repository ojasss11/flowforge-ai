import { PrismaClient } from "@/generated/prisma";

const RETRIABLE_ERROR_CODES = new Set([
  "P1001", // Can't reach database server
  "P1002", // Database server timed out
  "P1008", // Operations timed out
  "P1017", // Server closed the connection
]);

const RETRIABLE_MESSAGE_PATTERNS = [
  /can't reach database server/i,
  /server has closed the connection/i,
  /connection.*(timeout|timed out|refused|reset|terminated|closed)/i,
  /ECONNRESET/i,
  /ETIMEDOUT/i,
  /EPIPE/i,
  /Connection terminated unexpectedly/i,
];

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_BASE_DELAY_MS = 200;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export const isRetriableDbError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as { code?: string; message?: string };

  if (candidate.code && RETRIABLE_ERROR_CODES.has(candidate.code)) {
    return true;
  }

  const message = candidate.message ?? "";
  return RETRIABLE_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
};

export const withDbRetry = async <T>(
  operation: () => Promise<T>,
  opts?: {
    maxAttempts?: number;
    baseDelayMs?: number;
    label?: string;
  },
): Promise<T> => {
  const maxAttempts = opts?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const baseDelayMs = opts?.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
  const label = opts?.label ?? "database";

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (!isRetriableDbError(error) || attempt === maxAttempts) {
        throw error;
      }

      const delay =
        baseDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);

      if (process.env.NODE_ENV !== "production") {
        console.warn(
          `[db] ${label} transient failure (attempt ${attempt}/${maxAttempts}), retrying in ${delay}ms…`,
        );
      }

      await sleep(delay);
    }
  }

  throw lastError;
};

const createPrismaClient = () => {
  const client = new PrismaClient();

  return client.$extends({
    query: {
      $allOperations({ args, query }) {
        return withDbRetry(() => query(args), { label: "query" });
      },
    },
  });
};

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const connectWithRetry = () =>
  withDbRetry(() => prisma.$connect(), {
    label: "connect",
    maxAttempts: 6,
    baseDelayMs: 300,
  });

const connectPromise = connectWithRetry().catch((error) => {
  if (process.env.NODE_ENV !== "production") {
    console.error("[db] Initial connection failed after retries:", error);
  }
});

export const ensureDbConnection = () => connectPromise;

export default prisma;

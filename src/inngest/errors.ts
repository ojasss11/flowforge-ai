import { NonRetriableError } from "inngest";
import { redactSecrets } from "@/lib/redact";

/**
 * Execution errors are persisted and surfaced in the UI, so provider messages
 * and stacks are scrubbed of anything that looks like a credential first.
 */
export const serializeError = (error: unknown) => {
  if (error instanceof Error) {
    return {
      message: redactSecrets(error.message) ?? "",
      stack: redactSecrets(error.stack),
    };
  }

  return {
    message: redactSecrets(String(error)) ?? "",
    stack: undefined,
  };
};

export function requireValue<T>(
  value: T | null | undefined,
  nodeLabel: string,
  message: string,
): T {
  if (value == null || value === "") {
    throw new NonRetriableError(`${nodeLabel}: ${message}`);
  }

  return value;
}

export const configError = (nodeLabel: string, message: string): never => {
  throw new NonRetriableError(`${nodeLabel}: ${message}`);
};

export const wrapRuntimeError = (nodeLabel: string, error: unknown): never => {
  if (error instanceof NonRetriableError) {
    throw error;
  }

  const { message, stack } = serializeError(error);
  const wrapped = new Error(`${nodeLabel}: ${message}`);
  wrapped.stack = stack;
  throw wrapped;
};

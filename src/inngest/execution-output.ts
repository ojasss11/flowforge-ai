export type ExecutionStepStatus = "SUCCESS" | "FAILED" | "SKIPPED";

export type ExecutionStepLog = {
  nodeId: string;
  nodeName: string;
  nodeType: string;
  status: ExecutionStepStatus;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  output?: unknown;
  error?: string;
};

export type ExecutionOutput = {
  result: Record<string, unknown>;
  steps: ExecutionStepLog[];
};

export const contextDelta = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
) => {
  const delta: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(after)) {
    if (before[key] !== value) {
      delta[key] = value;
    }
  }

  return delta;
};

export const toJsonSafe = (value: unknown) =>
  JSON.parse(JSON.stringify(value ?? null)) as unknown;

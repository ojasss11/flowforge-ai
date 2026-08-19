export type AiTokenUsage = {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
};

export type AiCompletionRecord = {
  text: string | null;
  finishReason: string | null;
  model: string | null;
  responseId: string | null;
  usage: AiTokenUsage;
};

const toCount = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const readUsage = (value: unknown): AiTokenUsage => {
  if (!value || typeof value !== "object") {
    return { inputTokens: null, outputTokens: null, totalTokens: null };
  }

  const record = value as Record<string, unknown>;
  const inputTokens =
    toCount(record.inputTokens) ?? toCount(record.promptTokens);
  const outputTokens =
    toCount(record.outputTokens) ?? toCount(record.completionTokens);
  const totalTokens =
    toCount(record.totalTokens) ??
    (inputTokens != null && outputTokens != null
      ? inputTokens + outputTokens
      : null);

  return { inputTokens, outputTokens, totalTokens };
};

const extractText = (result: Record<string, unknown>): string | null => {
  if (typeof result.text === "string" && result.text.length > 0) {
    return result.text;
  }

  const steps = result.steps;
  if (!Array.isArray(steps)) {
    return null;
  }

  const texts: string[] = [];

  for (const step of steps) {
    if (!step || typeof step !== "object") {
      continue;
    }

    const content = (step as Record<string, unknown>).content;
    if (!Array.isArray(content)) {
      continue;
    }

    for (const part of content) {
      if (
        part &&
        typeof part === "object" &&
        (part as Record<string, unknown>).type === "text" &&
        typeof (part as Record<string, unknown>).text === "string"
      ) {
        texts.push((part as Record<string, unknown>).text as string);
      }
    }
  }

  return texts.join("") || null;
};

export const toAiCompletionRecord = (
  result: unknown,
  fallbackModel: string,
): AiCompletionRecord => {
  const record =
    result && typeof result === "object"
      ? (result as Record<string, unknown>)
      : {};

  const response =
    record.response && typeof record.response === "object"
      ? (record.response as Record<string, unknown>)
      : {};

  const usage = readUsage(record.totalUsage ?? record.usage);
  const model =
    (typeof response.modelId === "string" && response.modelId) ||
    fallbackModel;

  return {
    text: extractText(record),
    finishReason:
      typeof record.finishReason === "string" ? record.finishReason : null,
    model,
    responseId: typeof response.id === "string" ? response.id : null,
    usage,
  };
};

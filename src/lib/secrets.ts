import { CredentialType } from "@/generated/prisma";

export const maskSecret = (secret: string) => {
  const trimmed = secret.trim();

  if (trimmed.length <= 8) {
    return "****";
  }

  return `${trimmed.slice(0, 4)}...****`;
};

export const validateApiKey = (type: CredentialType, value: string) => {
  const trimmed = value.trim();

  if (trimmed.length < 8) {
    return "API key must be at least 8 characters";
  }

  if (/\s/.test(trimmed)) {
    return "API key cannot contain spaces";
  }

  if (type === CredentialType.OPENAI && !trimmed.startsWith("sk-")) {
    return "OpenAI keys typically start with sk-";
  }

  if (type === CredentialType.ANTHROPIC && !trimmed.startsWith("sk-ant-")) {
    return "Anthropic keys typically start with sk-ant-";
  }

  if (type === CredentialType.GEMINI && trimmed.length < 16) {
    return "Gemini keys are usually 16+ characters (often starting with AIza)";
  }

  return null;
};

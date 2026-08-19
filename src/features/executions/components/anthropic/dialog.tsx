"use client";

import { memo } from "react";
import { CredentialType } from "@/generated/prisma";
import {
  AiConfigDialog,
  type AiNodeFormValues,
} from "../shared/ai-config-dialog";

export const ANTHROPIC_MODELS = [
  { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5" },
  { id: "claude-3-5-sonnet-latest", label: "Claude 3.5 Sonnet" },
  { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku" },
  { id: "claude-3-opus-latest", label: "Claude 3 Opus" },
] as const;

export const ANTHROPIC_DEFAULT_MODEL = "claude-sonnet-4-5";

export type AnthropicFormValues = AiNodeFormValues;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: AnthropicFormValues) => void;
  defaultValues?: Partial<AnthropicFormValues>;
}

export const AnthropicDialog = memo((props: Props) => {
  return (
    <AiConfigDialog
      {...props}
      title="Anthropic Configuration"
      credentialType={CredentialType.ANTHROPIC}
      credentialLabel="Anthropic credential"
      logoSrc="/logos/anthropic.svg"
      models={ANTHROPIC_MODELS}
      defaultModel={ANTHROPIC_DEFAULT_MODEL}
      defaultVariableName="myAnthropic"
    />
  );
});

AnthropicDialog.displayName = "AnthropicDialog";

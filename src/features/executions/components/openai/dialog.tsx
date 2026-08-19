"use client";

import { memo } from "react";
import { CredentialType } from "@/generated/prisma";
import {
  AiConfigDialog,
  type AiNodeFormValues,
} from "../shared/ai-config-dialog";

export const OPENAI_MODELS = [
  { id: "gpt-4o", label: "GPT-4o" },
  { id: "gpt-4o-mini", label: "GPT-4o mini" },
  { id: "gpt-4-turbo", label: "GPT-4 Turbo" },
  { id: "gpt-4", label: "GPT-4" },
] as const;

export const OPENAI_DEFAULT_MODEL = "gpt-4o";

export type OpenAiFormValues = AiNodeFormValues;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: OpenAiFormValues) => void;
  defaultValues?: Partial<OpenAiFormValues>;
}

export const OpenAiDialog = memo((props: Props) => {
  return (
    <AiConfigDialog
      {...props}
      title="OpenAI Configuration"
      credentialType={CredentialType.OPENAI}
      credentialLabel="OpenAI credential"
      logoSrc="/logos/openai.svg"
      models={OPENAI_MODELS}
      defaultModel={OPENAI_DEFAULT_MODEL}
      defaultVariableName="myOpenAi"
    />
  );
});

OpenAiDialog.displayName = "OpenAiDialog";

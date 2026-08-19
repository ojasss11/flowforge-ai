"use client";

import { memo } from "react";
import { CredentialType } from "@/generated/prisma";
import {
  AiConfigDialog,
  type AiNodeFormValues,
} from "../shared/ai-config-dialog";

export const GEMINI_MODELS = [
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
  { id: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash-Lite" },
  { id: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
  { id: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
] as const;

export const GEMINI_DEFAULT_MODEL = "gemini-2.0-flash";

export type GeminiFormValues = AiNodeFormValues;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GeminiFormValues) => void;
  defaultValues?: Partial<GeminiFormValues>;
}

export const GeminiDialog = memo((props: Props) => {
  return (
    <AiConfigDialog
      {...props}
      title="Gemini Configuration"
      credentialType={CredentialType.GEMINI}
      credentialLabel="Gemini credential"
      logoSrc="/logos/gemini.svg"
      models={GEMINI_MODELS}
      defaultModel={GEMINI_DEFAULT_MODEL}
      defaultVariableName="myGemini"
    />
  );
});

GeminiDialog.displayName = "GeminiDialog";

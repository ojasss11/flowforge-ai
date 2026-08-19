import { generateText } from "ai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { NodeExecutor } from "@/features/executions/types";
import { geminiChannel } from "@/inngest/channels/gemini";
import { decryptCredentialOnDemand } from "@/inngest/credentials";
import { requireValue, wrapRuntimeError } from "@/inngest/errors";
import { interpolateTemplate } from "@/inngest/template";
import { toAiCompletionRecord } from "@/inngest/ai-result";

type GeminiData = {
  variableName?: string;
  credentialId?: string;
  model?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

export const geminiExecutor: NodeExecutor<GeminiData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "Gemini node";

  await publish(
    geminiChannel(userId).status({
      nodeId,
      status: "loading",
    }),
  );

  try {
    const variableName = requireValue(
      data.variableName,
      nodeLabel,
      "Variable name is missing",
    );
    const credentialId = requireValue(
      data.credentialId,
      nodeLabel,
      "Credential is required",
    );
    const userPromptTemplate = requireValue(
      data.userPrompt,
      nodeLabel,
      "User prompt is missing",
    );

    const systemPrompt = interpolateTemplate(
      data.systemPrompt,
      context,
      "You are a helpful assistant.",
    );
    const userPrompt = interpolateTemplate(userPromptTemplate, context);
    const apiKey = await decryptCredentialOnDemand({
      credentialId,
      userId,
      nodeLabel,
    });

    const google = createGoogleGenerativeAI({ apiKey });

    const result = await step.ai.wrap("gemini-generate-text", generateText, {
      model: google(data.model || "gemini-2.0-flash"),
      system: systemPrompt,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        recordInputs: false,
        recordOutputs: false,
      },
    });

    const completion = toAiCompletionRecord(
      result,
      data.model || "gemini-2.0-flash",
    );

    await publish(
      geminiChannel(userId).status({
        nodeId,
        status: "success",
      }),
    );

    return {
      ...context,
      [variableName]: completion,
    };
  } catch (error) {
    await publish(
      geminiChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

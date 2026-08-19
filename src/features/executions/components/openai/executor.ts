import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import type { NodeExecutor } from "@/features/executions/types";
import { openAiChannel } from "@/inngest/channels/openai";
import { decryptCredentialOnDemand } from "@/inngest/credentials";
import { requireValue, wrapRuntimeError } from "@/inngest/errors";
import { interpolateTemplate } from "@/inngest/template";
import { toAiCompletionRecord } from "@/inngest/ai-result";

type OpenAiData = {
  variableName?: string;
  credentialId?: string;
  model?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

export const openAiExecutor: NodeExecutor<OpenAiData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "OpenAI node";

  await publish(
    openAiChannel(userId).status({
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

    const openai = createOpenAI({ apiKey });

    const result = await step.ai.wrap("openai-generate-text", generateText, {
      model: openai(data.model || "gpt-4o"),
      system: systemPrompt,
      prompt: userPrompt,
      experimental_telemetry: {
        isEnabled: true,
        recordInputs: false,
        recordOutputs: false,
      },
    });

    const completion = toAiCompletionRecord(result, data.model || "gpt-4o");

    await publish(
      openAiChannel(userId).status({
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
      openAiChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

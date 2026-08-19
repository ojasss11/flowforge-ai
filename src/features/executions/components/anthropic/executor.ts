import { generateText } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import type { NodeExecutor } from "@/features/executions/types";
import { anthropicChannel } from "@/inngest/channels/anthropic";
import { decryptCredentialOnDemand } from "@/inngest/credentials";
import { requireValue, wrapRuntimeError } from "@/inngest/errors";
import { interpolateTemplate } from "@/inngest/template";
import { toAiCompletionRecord } from "@/inngest/ai-result";

type AnthropicData = {
  variableName?: string;
  credentialId?: string;
  model?: string;
  systemPrompt?: string;
  userPrompt?: string;
};

export const anthropicExecutor: NodeExecutor<AnthropicData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "Anthropic node";

  await publish(
    anthropicChannel(userId).status({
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

    const anthropic = createAnthropic({ apiKey });

    const result = await step.ai.wrap(
      "anthropic-generate-text",
      generateText,
      {
        model: anthropic(data.model || "claude-sonnet-4-5"),
        system: systemPrompt,
        prompt: userPrompt,
        experimental_telemetry: {
          isEnabled: true,
          recordInputs: false,
          recordOutputs: false,
        },
      },
    );

    const completion = toAiCompletionRecord(
      result,
      data.model || "claude-sonnet-4-5",
    );

    await publish(
      anthropicChannel(userId).status({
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
      anthropicChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

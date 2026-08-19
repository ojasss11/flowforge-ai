import { decode } from "html-entities";
import type { NodeExecutor } from "@/features/executions/types";
import { slackChannel } from "@/inngest/channels/slack";
import ky from "ky";
import { interpolateTemplate } from "@/inngest/template";
import { configError, wrapRuntimeError } from "@/inngest/errors";

type SlackData = {
  variableName?: string;
  webhookUrl?: string;
  content?: string;
};

export const slackExecutor: NodeExecutor<SlackData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "Slack node";

  await publish(
    slackChannel(userId).status({
      nodeId,
      status: "loading",
    }),
  );

  try {
    if (!data.content) {
      configError(nodeLabel, "Message content is required");
    }
    if (!data.webhookUrl) {
      configError(nodeLabel, "Webhook URL is required");
    }
    if (!data.variableName) {
      configError(nodeLabel, "Variable name is missing");
    }

    const content = decode(interpolateTemplate(data.content, context));

    const result = await step.run(`slack-webhook:${nodeId}`, async () => {
      await ky.post(data.webhookUrl!, {
        json: {
          text: content || "(empty message)",
        },
      });

      return {
        ...context,
        [data.variableName!]: {
          text: content || null,
        },
      };
    });

    await publish(
      slackChannel(userId).status({
        nodeId,
        status: "success",
      }),
    );

    return result;
  } catch (error) {
    await publish(
      slackChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

import { decode } from "html-entities";
import type { NodeExecutor } from "@/features/executions/types";
import { discordChannel } from "@/inngest/channels/discord";
import ky from "ky";
import { interpolateTemplate } from "@/inngest/template";
import { configError, wrapRuntimeError } from "@/inngest/errors";

type DiscordData = {
  variableName?: string;
  webhookUrl?: string;
  content?: string;
  username?: string;
};

export const discordExecutor: NodeExecutor<DiscordData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "Discord node";

  await publish(
    discordChannel(userId).status({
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

    const content = decode(interpolateTemplate(data.content, context)).slice(
      0,
      2000,
    );
    const username = data.username
      ? decode(interpolateTemplate(data.username, context))
      : undefined;

    const result = await step.run(`discord-webhook:${nodeId}`, async () => {
      await ky.post(data.webhookUrl!, {
        json: {
          content: content || "(empty message)",
          username,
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
      discordChannel(userId).status({
        nodeId,
        status: "success",
      }),
    );

    return result;
  } catch (error) {
    await publish(
      discordChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

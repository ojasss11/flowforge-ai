"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { openAiChannel } from "@/inngest/channels/openai";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type OpenAiToken = Realtime.Token<
  typeof openAiChannel,
  ["status"]
>;

export async function fetchOpenAiRealtimeToken(): Promise<OpenAiToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: openAiChannel(userId),
    topics: ["status"],
  });

  return token;
};

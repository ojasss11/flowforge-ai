"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { slackChannel } from "@/inngest/channels/slack";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type SlackToken = Realtime.Token<
  typeof slackChannel,
  ["status"]
>;

export async function fetchSlackRealtimeToken(): Promise<SlackToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: slackChannel(userId),
    topics: ["status"],
  });

  return token;
};

"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { slackChannel } from "@/inngest/channels/slack";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type SlackToken = Realtime.Subscribe.Token<ReturnType<typeof slackChannel>, ["status"]>;

export async function fetchSlackRealtimeToken(): Promise<SlackToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: slackChannel(userId),
    topics: ["status"],
  });

  return token;
};

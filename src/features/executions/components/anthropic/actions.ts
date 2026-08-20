"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { anthropicChannel } from "@/inngest/channels/anthropic";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type AnthropicToken = Realtime.Subscribe.Token<ReturnType<typeof anthropicChannel>, ["status"]>;

export async function fetchAnthropicRealtimeToken(): Promise<AnthropicToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: anthropicChannel(userId),
    topics: ["status"],
  });

  return token;
};

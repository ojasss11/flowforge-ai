"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { discordChannel } from "@/inngest/channels/discord";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type DiscordToken = Realtime.Subscribe.Token<ReturnType<typeof discordChannel>, ["status"]>;

export async function fetchDiscordRealtimeToken(): Promise<DiscordToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: discordChannel(userId),
    topics: ["status"],
  });

  return token;
};

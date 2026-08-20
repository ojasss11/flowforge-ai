"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { stripeTriggerChannel } from "@/inngest/channels/stripe-trigger";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type StripeTriggerToken = Realtime.Subscribe.Token<ReturnType<typeof stripeTriggerChannel>, ["status"]>;

export async function fetchStripeTriggerRealtimeToken(): Promise<StripeTriggerToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: stripeTriggerChannel(userId),
    topics: ["status"],
  });

  return token;
};

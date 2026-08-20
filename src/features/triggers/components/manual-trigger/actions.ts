"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { manualTriggerChannel } from "@/inngest/channels/manual-trigger";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type ManualTriggerToken = Realtime.Subscribe.Token<ReturnType<typeof manualTriggerChannel>, ["status"]>;

export async function fetchManualTriggerRealtimeToken(): Promise<ManualTriggerToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: manualTriggerChannel(userId),
    topics: ["status"],
  });

  return token;
};

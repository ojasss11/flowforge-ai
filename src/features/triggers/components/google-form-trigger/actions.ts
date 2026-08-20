"use server";

import type { Realtime } from "inngest";
import { getSubscriptionToken } from "inngest/realtime";
import { googleFormTriggerChannel } from "@/inngest/channels/google-form-trigger";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type GoogleFormTriggerToken = Realtime.Subscribe.Token<ReturnType<typeof googleFormTriggerChannel>, ["status"]>;

export async function fetchGoogleFormTriggerRealtimeToken(): Promise<GoogleFormTriggerToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: googleFormTriggerChannel(userId),
    topics: ["status"],
  });

  return token;
};

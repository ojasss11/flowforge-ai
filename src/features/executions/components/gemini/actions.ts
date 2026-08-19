"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { geminiChannel } from "@/inngest/channels/gemini";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type GeminiToken = Realtime.Token<
  typeof geminiChannel,
  ["status"]
>;

export async function fetchGeminiRealtimeToken(): Promise<GeminiToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: geminiChannel(userId),
    topics: ["status"],
  });

  return token;
};

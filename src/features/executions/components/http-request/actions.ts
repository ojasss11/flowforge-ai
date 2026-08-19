"use server";

import { getSubscriptionToken, type Realtime } from "@inngest/realtime";
import { httpRequestChannel } from "@/inngest/channels/http-request";
import { inngest } from "@/inngest/client";
import { requireUserId } from "@/lib/auth-utils";

export type HttpRequestToken = Realtime.Token<
  typeof httpRequestChannel,
  ["status"]
>;

export async function fetchHttpRequestRealtimeToken(): Promise<HttpRequestToken> {
  const userId = await requireUserId();

  const token = await getSubscriptionToken(inngest, {
    channel: httpRequestChannel(userId),
    topics: ["status"],
  });

  return token;
};

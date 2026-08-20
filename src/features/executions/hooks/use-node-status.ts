import type { Realtime } from "inngest";
import { useRealtime } from "inngest/react";
import { useEffect, useState } from "react";
import type { NodeStatus } from "@/components/react-flow/node-status-indicator";

type RealtimeDataMessage = Extract<Realtime.Message, { kind: "data" }>;

interface UseNodeStatusOptions {
  nodeId: string;
  channel: string;
  topic: string;
  refreshToken: () => Promise<Realtime.Subscribe.Token>;
}

const normalizeStatus = (status: unknown): NodeStatus | null => {
  if (status === "loading" || status === "running") {
    return "loading";
  }
  if (status === "success" || status === "completed") {
    return "success";
  }
  if (status === "error" || status === "failed") {
    return "error";
  }
  return null;
};

const messageTime = (createdAt: unknown, index: number) => {
  const parsed = new Date(String(createdAt ?? "")).getTime();
  return Number.isFinite(parsed) ? parsed : index;
};

export function useNodeStatus({
  nodeId,
  channel,
  topic,
  refreshToken,
}: UseNodeStatusOptions) {
  const [status, setStatus] = useState<NodeStatus>("initial");

  const { messages } = useRealtime({
    token: refreshToken,
    enabled: true,
  });

  const data = messages.all as unknown as RealtimeDataMessage[];

  useEffect(() => {
    if (!data?.length) {
      return;
    }

    const matchingMessages = data
      .map((msg, index) => ({ msg, index }))
      .filter(({ msg }) => {
        if (msg.kind !== "data") {
          return false;
        }

        const payload = msg.data;
        return (
          // Channels are scoped per user (`<name>/<userId>`).
          (msg.channel === channel || msg.channel?.startsWith(`${channel}/`)) &&
          msg.topic === topic &&
          typeof payload === "object" &&
          payload !== null &&
          "nodeId" in payload &&
          (payload as { nodeId?: string }).nodeId === nodeId
        );
      })
      .sort((a, b) => {
        if (a.msg.kind !== "data" || b.msg.kind !== "data") {
          return a.index - b.index;
        }

        const delta =
          messageTime(a.msg.createdAt, a.index) -
          messageTime(b.msg.createdAt, b.index);

        return delta !== 0 ? delta : a.index - b.index;
      });

    if (matchingMessages.length === 0) {
      return;
    }

    const latest = matchingMessages[matchingMessages.length - 1]?.msg;
    if (latest?.kind !== "data") {
      return;
    }

    const nextStatus = normalizeStatus(
      (latest.data as { status?: unknown }).status,
    );
    if (nextStatus) {
      setStatus(nextStatus);
    }
  }, [data, nodeId, channel, topic]);

  return status;
}

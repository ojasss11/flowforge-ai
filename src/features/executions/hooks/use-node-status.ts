import type { Realtime } from "@inngest/realtime";
import { useInngestSubscription } from "@inngest/realtime/hooks";
import { useEffect, useState } from "react";
import type { NodeStatus } from "@/components/react-flow/node-status-indicator";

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

  const { data } = useInngestSubscription({
    refreshToken,
    enabled: true,
  });

  useEffect(() => {
    if (!data?.length) {
      return;
    }

    const messages = data
      .map((msg, index) => ({ msg, index }))
      .filter(
        ({ msg }) =>
          msg.kind === "data" &&
          // Channels are scoped per user (`<name>/<userId>`).
          (msg.channel === channel || msg.channel?.startsWith(`${channel}/`)) &&
          msg.topic === topic &&
          msg.data.nodeId === nodeId,
      )
      .sort((a, b) => {
        if (a.msg.kind !== "data" || b.msg.kind !== "data") {
          return a.index - b.index;
        }

        const delta =
          messageTime(a.msg.createdAt, a.index) -
          messageTime(b.msg.createdAt, b.index);

        return delta !== 0 ? delta : a.index - b.index;
      });

    if (messages.length === 0) {
      return;
    }

    const latest = messages[messages.length - 1]?.msg;
    if (latest?.kind !== "data") {
      return;
    }

    const nextStatus = normalizeStatus(latest.data.status);
    if (nextStatus) {
      setStatus(nextStatus);
    }
  }, [data, nodeId, channel, topic]);

  return status;
}

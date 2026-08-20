import { realtime, staticSchema } from "inngest/realtime";

export type NodeStatusPayload = {
  nodeId: string;
  status: "loading" | "success" | "error";
};

const nodeStatusSchema = staticSchema<NodeStatusPayload>();

export const createUserScopedChannel = (baseName: string) =>
  realtime.channel({
    name: (userId: string) => `${baseName}/${userId}`,
    topics: {
      status: { schema: nodeStatusSchema },
    },
  });

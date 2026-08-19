import { NodeType } from "@/generated/prisma";

export type WorkflowDagNode = {
  id: string;
  name: string;
  type: NodeType;
  data: Record<string, unknown>;
};

export type WorkflowDagConnection = {
  fromNodeId: string;
  toNodeId: string;
};

export type WorkflowDagSnapshot = {
  userId: string;
  nodes: WorkflowDagNode[];
  connections: WorkflowDagConnection[];
};

export const toJsonRecord = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
};

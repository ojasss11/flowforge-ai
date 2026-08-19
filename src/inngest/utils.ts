import { createId } from "@paralleldrive/cuid2";
import prisma from "@/lib/db";
import toposort from "toposort";
import { inngest } from "./client";
import {
  toJsonRecord,
  type WorkflowDagConnection,
  type WorkflowDagNode,
  type WorkflowDagSnapshot,
} from "./dag";

export const topologicalSort = <
  N extends { id: string },
  C extends { fromNodeId: string; toNodeId: string },
>(
  nodes: N[],
  connections: C[],
): N[] => {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  const edges: [string, string][] = connections
    .filter(
      (connection) =>
        nodeMap.has(connection.fromNodeId) &&
        nodeMap.has(connection.toNodeId) &&
        connection.fromNodeId !== connection.toNodeId,
    )
    .map((connection) => [connection.fromNodeId, connection.toNodeId]);

  if (edges.length === 0) {
    return nodes;
  }

  const connectedIds = new Set(edges.flat());
  const isolated = nodes.filter((node) => !connectedIds.has(node.id));

  let sortedIds: string[];
  try {
    sortedIds = [...new Set(toposort(edges))];
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("cyclic")
    ) {
      throw new Error("Workflow contains a cycle");
    }
    throw error;
  }

  const sortedConnected = sortedIds
    .map((id) => nodeMap.get(id))
    .filter((node): node is N => Boolean(node));

  return [...isolated, ...sortedConnected];
};

const snapshotWorkflowDag = async (
  workflowId: string,
): Promise<WorkflowDagSnapshot> => {
  const workflow = await prisma.workflow.findUniqueOrThrow({
    where: { id: workflowId },
    include: {
      nodes: true,
      connections: true,
    },
  });

  return {
    userId: workflow.userId,
    nodes: workflow.nodes.map(
      (node): WorkflowDagNode => ({
        id: node.id,
        name: node.name,
        type: node.type,
        data: toJsonRecord(node.data),
      }),
    ),
    connections: workflow.connections.map(
      (connection): WorkflowDagConnection => ({
        fromNodeId: connection.fromNodeId,
        toNodeId: connection.toNodeId,
      }),
    ),
  };
};

export const sendWorkflowExecution = async (data: {
  workflowId: string;
  initialData?: Record<string, unknown>;
}) => {
  const dag = await snapshotWorkflowDag(data.workflowId);

  return inngest.send({
    name: "workflows/execute.workflow",
    data: {
      workflowId: data.workflowId,
      initialData: data.initialData,
      dag,
    },
    id: createId(),
  });
};

import { NonRetriableError } from "inngest";
import { inngest } from "./client";
import prisma from "@/lib/db";
import { topologicalSort } from "./utils";
import { ExecutionStatus, NodeType } from "@/generated/prisma";
import { getExecutor } from "@/features/executions/lib/executor-registry";
import { serializeError } from "./errors";
import {
  contextDelta,
  toJsonSafe,
  type ExecutionOutput,
  type ExecutionStepLog,
} from "./execution-output";
import { toJsonRecord, type WorkflowDagSnapshot } from "./dag";

const persistExecutionOutput = async ({
  inngestEventId,
  status,
  output,
  error,
  errorStack,
  completed,
}: {
  inngestEventId: string;
  status: ExecutionStatus;
  output: ExecutionOutput;
  error?: string;
  errorStack?: string;
  completed?: boolean;
}) => {
  await prisma.execution.updateMany({
    where: { inngestEventId },
    data: {
      status,
      output: toJsonSafe(output) as object,
      error: error ?? null,
      errorStack: errorStack ?? null,
      ...(completed ? { completedAt: new Date() } : {}),
    },
  });
};

export const executeWorkflow = inngest.createFunction(
  {
    id: "execute-workflow",
    retries: process.env.NODE_ENV === "production" ? 3 : 0,
    triggers: [{ event: "workflows/execute.workflow" }],
    onFailure: async ({ event }) => {
      const failedEventId = event.data.event.id;
      const { message, stack } = serializeError(event.data.error);

      await prisma.execution.updateMany({
        where: { inngestEventId: failedEventId },
        data: {
          status: ExecutionStatus.FAILED,
          error: message,
          errorStack: stack,
          completedAt: new Date(),
        },
      });
    },
  },
  async ({ event, step }) => {
    const publish = inngest.realtime.publish.bind(inngest.realtime);
    const inngestEventId = event.id;
    const workflowId = event.data.workflowId as string | undefined;

    if (!inngestEventId || !workflowId) {
      throw new NonRetriableError("Event ID or workflow ID is missing");
    }

    await step.run("create-execution", async () => {
      return prisma.execution.create({
        data: {
          workflowId,
          inngestEventId,
          status: ExecutionStatus.RUNNING,
        },
      });
    });

    const { sortedNodes, userId } = await step.run(
      "prepare-workflow",
      async () => {
        const snapshot = event.data.dag as WorkflowDagSnapshot | undefined;

        if (snapshot && Array.isArray(snapshot.nodes) && snapshot.userId) {
          return {
            userId: snapshot.userId,
            sortedNodes: topologicalSort(snapshot.nodes, snapshot.connections),
          };
        }

        const workflow = await prisma.workflow.findUniqueOrThrow({
          where: { id: workflowId },
          include: {
            nodes: true,
            connections: true,
          },
        });

        return {
          userId: workflow.userId,
          sortedNodes: topologicalSort(
            workflow.nodes.map((node) => ({
              id: node.id,
              name: node.name,
              type: node.type,
              data: toJsonRecord(node.data),
            })),
            workflow.connections,
          ),
        };
      },
    );

    let context: Record<string, unknown> =
      (event.data.initialData as Record<string, unknown> | undefined) || {};
    const steps: ExecutionStepLog[] = [];

    for (const node of sortedNodes) {
      if (node.type === NodeType.INITIAL) {
        const now = new Date().toISOString();
        steps.push({
          nodeId: node.id,
          nodeName: node.name,
          nodeType: node.type,
          status: "SKIPPED",
          startedAt: now,
          completedAt: now,
          durationMs: 0,
        });
        continue;
      }

      const startedAt = new Date();
      const previousContext = context;

      try {
        const executor = getExecutor(node.type);
        context = await executor({
          data: toJsonRecord(node.data),
          nodeId: node.id,
          userId,
          context,
          step,
          publish,
        });

        const completedAt = new Date();
        steps.push({
          nodeId: node.id,
          nodeName: node.name,
          nodeType: node.type,
          status: "SUCCESS",
          startedAt: startedAt.toISOString(),
          completedAt: completedAt.toISOString(),
          durationMs: completedAt.getTime() - startedAt.getTime(),
          output: contextDelta(previousContext, context),
        });

        await step.run(`checkpoint-${node.id}`, async () => {
          await persistExecutionOutput({
            inngestEventId,
            status: ExecutionStatus.RUNNING,
            output: { result: context, steps },
          });
        });
      } catch (error) {
        const completedAt = new Date();
        const { message, stack } = serializeError(error);

        steps.push({
          nodeId: node.id,
          nodeName: node.name,
          nodeType: node.type,
          status: "FAILED",
          startedAt: startedAt.toISOString(),
          completedAt: completedAt.toISOString(),
          durationMs: completedAt.getTime() - startedAt.getTime(),
          error: message,
        });

        await persistExecutionOutput({
          inngestEventId,
          status: ExecutionStatus.FAILED,
          output: { result: context, steps },
          error: message,
          errorStack: stack,
          completed: true,
        });

        throw error;
      }
    }

    await step.run("complete-execution", async () => {
      await persistExecutionOutput({
        inngestEventId,
        status: ExecutionStatus.SUCCESS,
        output: { result: context, steps },
        completed: true,
      });
    });

    return {
      workflowId,
      result: context,
    };
  },
);

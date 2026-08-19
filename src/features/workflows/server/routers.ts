import { generateSlug } from "random-word-slugs";
import prisma from "@/lib/db";
import type { Node, Edge } from "@xyflow/react";
import { createTRPCRouter, premiumProcedure, protectedProcedure } from "@/trpc/init";
import { TRPCError } from "@trpc/server";
import z from "zod";
import { NodeType, Prisma } from "@/generated/prisma";
import { sendWorkflowExecution } from "@/inngest/utils";
import { buildWorkflowWebhookUrl } from "@/lib/webhook-auth";
import { rateLimit } from "@/lib/rate-limit";
import { createId } from "@paralleldrive/cuid2";
import {
  getWorkflowTemplate,
  WORKFLOW_TEMPLATE_IDS,
} from "@/features/workflows/lib/templates";
import {
  boundedJsonRecord,
  displayNameSchema,
  entityIdSchema,
  paginationSchema,
  searchSchema,
} from "@/lib/validation";

const MAX_NODES = 250;
const MAX_EDGES = 500;
const MAX_NODE_DATA_BYTES = 32_000;

const workflowNotFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Workflow not found" });

const requireOwnedWorkflow = async (id: string, userId: string) => {
  const workflow = await prisma.workflow.findFirst({
    where: { id, userId },
  });

  if (!workflow) {
    throw workflowNotFound();
  }

  return workflow;
};

const graphSchema = z
  .object({
    id: entityIdSchema,
    nodes: z
      .array(
        z.object({
          id: entityIdSchema,
          type: z.enum(NodeType),
          position: z.object({
            x: z.number().finite(),
            y: z.number().finite(),
          }),
          data: boundedJsonRecord(MAX_NODE_DATA_BYTES).optional(),
        }),
      )
      .max(MAX_NODES),
    edges: z
      .array(
        z.object({
          source: entityIdSchema,
          target: entityIdSchema,
          sourceHandle: z.string().max(100).nullish(),
          targetHandle: z.string().max(100).nullish(),
        }),
      )
      .max(MAX_EDGES),
  })
  .superRefine((input, ctx) => {
    const nodeIds = new Set<string>();

    for (const node of input.nodes) {
      if (nodeIds.has(node.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["nodes"],
          message: "Duplicate node id",
        });
        return;
      }
      nodeIds.add(node.id);
    }

    // Edges may only reference nodes submitted in this payload, otherwise a
    // crafted request could attach connections to another tenant's nodes.
    for (const edge of input.edges) {
      if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges"],
          message: "Edge references an unknown node",
        });
        return;
      }
    }
  });

export const workflowsRouter = createTRPCRouter({
  execute: protectedProcedure
    .input(z.object({ id: entityIdSchema }))
    .mutation(async ({ input, ctx }) => {
      // Each run fans out to Inngest and can spend paid AI credits.
      const limit = rateLimit({
        key: `workflow-execute:${ctx.auth.user.id}`,
        limit: 30,
        windowMs: 60_000,
      });

      if (!limit.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many executions. Try again in a moment.",
        });
      }

      const workflow = await requireOwnedWorkflow(input.id, ctx.auth.user.id);

      await sendWorkflowExecution({
        workflowId: workflow.id,
      });

      return workflow;
    }),
  create: premiumProcedure.mutation(({ ctx }) => {
    return prisma.workflow.create({
      data: {
        name: generateSlug(3),
        userId: ctx.auth.user.id,
        nodes: {
          create: {
            type: NodeType.INITIAL,
            position: { x: 0, y: 0 },
            name: NodeType.INITIAL,
          },
        },
      },
    });
  }),
  createFromTemplate: premiumProcedure
    .input(z.object({ templateId: z.enum(WORKFLOW_TEMPLATE_IDS) }))
    .mutation(async ({ ctx, input }) => {
      const template = getWorkflowTemplate(input.templateId);
      const nodeIds = new Map(
        template.nodes.map((node) => [node.key, createId()] as const),
      );

      return prisma.$transaction(async (tx) => {
        const workflow = await tx.workflow.create({
          data: {
            name: template.name,
            userId: ctx.auth.user.id,
          },
        });

        await tx.node.createMany({
          data: template.nodes.map((node) => ({
            id: nodeIds.get(node.key)!,
            workflowId: workflow.id,
            name: node.type,
            type: node.type,
            position: node.position,
            data: node.data as Prisma.InputJsonObject,
          })),
        });

        await tx.connection.createMany({
          data: template.edges.map((edge) => ({
            workflowId: workflow.id,
            fromNodeId: nodeIds.get(edge.from)!,
            toNodeId: nodeIds.get(edge.to)!,
          })),
        });

        return workflow;
      });
    }),
  remove: protectedProcedure
    .input(z.object({ id: entityIdSchema }))
    .mutation(async ({ ctx, input }) => {
      const workflow = await requireOwnedWorkflow(input.id, ctx.auth.user.id);

      return prisma.workflow.delete({
        where: { id: workflow.id },
      });
    }),
  update: protectedProcedure
    .input(graphSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, nodes, edges } = input;

      const workflow = await requireOwnedWorkflow(id, ctx.auth.user.id);

      const seenEdges = new Set<string>();
      const connections = edges.flatMap((edge) => {
        const fromOutput = edge.sourceHandle || "main";
        const toInput = edge.targetHandle || "main";
        const key = `${edge.source}:${edge.target}:${fromOutput}:${toInput}`;

        if (seenEdges.has(key)) {
          return [];
        }
        seenEdges.add(key);

        return [
          {
            workflowId: id,
            fromNodeId: edge.source,
            toNodeId: edge.target,
            fromOutput,
            toInput,
          },
        ];
      });

      // Transaction to ensure consistency
      return await prisma.$transaction(async (tx) => {
        // Delete existing nodes and connections (cascade deletes connections)
        await tx.node.deleteMany({
          where: { workflowId: id },
        });

        // Create nodes
        await tx.node.createMany({
          data: nodes.map((node) => ({
            id: node.id,
            workflowId: id,
            name: node.type,
            type: node.type,
            position: node.position,
            data: (node.data ?? {}) as Prisma.InputJsonObject,
          })),
        });

        // Create connections
        await tx.connection.createMany({
          data: connections,
        });

        // Update workflow's updateAt timestamp
        await tx.workflow.update({
          where: { id },
          data: { updatedAt: new Date() },
        });

        return workflow;
      });
    }),
  updateName: protectedProcedure
    .input(z.object({ id: entityIdSchema, name: displayNameSchema }))
    .mutation(async ({ ctx, input }) => {
      const workflow = await requireOwnedWorkflow(input.id, ctx.auth.user.id);

      return prisma.workflow.update({
        where: { id: workflow.id },
        data: { name: input.name },
      });
    }),
  getOne: protectedProcedure
    .input(z.object({ id: entityIdSchema }))
    .query(async ({ ctx, input }) => {
      const workflow = await prisma.workflow.findFirst({
        where: { id: input.id, userId: ctx.auth.user.id },
        include: { nodes: true, connections: true },
      });

      if (!workflow) {
        throw workflowNotFound();
      }

      // Transform server nodes to react-flow compatible nodes
      const nodes: Node[] = workflow.nodes.map((node) => ({
        id: node.id,
        type: node.type,
        position: node.position as { x: number, y: number },
        data: (node.data as Record<string, unknown>) || {},
      }));

      // Transform server connections to react-flow compatible edges
      const edges: Edge[] = workflow.connections.map((connection) => ({
        id: connection.id,
        source: connection.fromNodeId,
        target: connection.toNodeId,
        sourceHandle: connection.fromOutput,
        targetHandle: connection.toInput,
      }));

      return {
        id: workflow.id,
        name: workflow.name,
        nodes,
        edges,
      };
    }),
  getWebhookConfig: protectedProcedure
    .input(
      z.object({
        id: entityIdSchema,
        kind: z.enum(["google-form", "stripe"]),
      }),
    )
    .query(async ({ ctx, input }) => {
      const workflow = await prisma.workflow.findFirst({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
        select: { id: true },
      });

      if (!workflow) {
        throw workflowNotFound();
      }

      return {
        url: buildWorkflowWebhookUrl(input.kind, workflow.id),
        headerName: "x-webhook-token",
      };
    }),
  getMany: protectedProcedure
    .input(
      z.object({
        ...paginationSchema,
        search: searchSchema,
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search } = input;

      const [items, totalCount] = await Promise.all([
        prisma.workflow.findMany({
          skip: (page - 1) * pageSize,
          take: pageSize,
          where: { 
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
          orderBy: {
            updatedAt: "desc",
          },
        }),
        prisma.workflow.count({
          where: {
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        }),
      ]);

      const totalPages = Math.ceil(totalCount / pageSize);
      const hasNextPage = page < totalPages;
      const hasPreviousPage = page > 1;

      return {
        items,
        page,
        pageSize,
        totalCount,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      };
    }),
});

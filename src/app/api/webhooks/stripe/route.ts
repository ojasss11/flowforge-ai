import { sendWorkflowExecution } from "@/inngest/utils";
import prisma from "@/lib/db";
import {
  getWebhookTokenFromRequest,
  verifyStripeSignature,
  verifyWorkflowWebhookToken,
} from "@/lib/webhook-auth";
import {
  enforceWebhookRateLimit,
  logWebhookFailure,
  readBoundedBody,
  webhookError,
} from "@/lib/webhook-guard";
import { NodeType } from "@/generated/prisma";
import { type NextRequest, NextResponse } from "next/server";
import z from "zod";

const payloadSchema = z.object({
  id: z.string().max(200).optional(),
  type: z.string().max(200).optional(),
  created: z.number().optional(),
  livemode: z.boolean().optional(),
  data: z.object({ object: z.unknown().optional() }).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const limited = enforceWebhookRateLimit(request, "stripe");
    if (limited) {
      return limited;
    }

    const url = new URL(request.url);
    const workflowId = url.searchParams.get("workflowId");
    const token = getWebhookTokenFromRequest(request, url);
    const stripeSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const signature = request.headers.get("stripe-signature");

    if (!workflowId || !verifyWorkflowWebhookToken(workflowId, token)) {
      return webhookError("unauthorized");
    }

    const rawBody = await readBoundedBody(request);
    if (rawBody === null) {
      return webhookError("payload_too_large");
    }

    if (stripeSecret) {
      const validSignature = verifyStripeSignature(
        rawBody,
        signature,
        stripeSecret,
      );
      if (!validSignature) {
        return webhookError("unauthorized");
      }
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
      include: {
        nodes: {
          where: { type: NodeType.STRIPE_TRIGGER },
          take: 1,
        },
      },
    });

    if (!workflow || workflow.nodes.length === 0) {
      return webhookError("not_found");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return webhookError("invalid_payload");
    }

    const parsed = payloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return webhookError("invalid_payload");
    }

    const body = parsed.data;

    await sendWorkflowExecution({
      workflowId,
      initialData: {
        stripe: {
          eventId: body.id,
          eventType: body.type,
          timestamp: body.created,
          livemode: body.livemode,
          raw: body.data?.object,
        },
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    logWebhookFailure("Stripe", error);
    return webhookError("internal_error");
  }
}

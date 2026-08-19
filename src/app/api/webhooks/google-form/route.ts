import { sendWorkflowExecution } from "@/inngest/utils";
import prisma from "@/lib/db";
import { getWebhookTokenFromRequest, verifyWorkflowWebhookToken } from "@/lib/webhook-auth";
import {
  enforceWebhookRateLimit,
  logWebhookFailure,
  readBoundedBody,
  webhookError,
} from "@/lib/webhook-guard";
import { NodeType } from "@/generated/prisma";
import { type NextRequest, NextResponse } from "next/server";
import z from "zod";

const payloadSchema = z.looseObject({
  formId: z.string().max(200).optional(),
  formTitle: z.string().max(500).optional(),
  responseId: z.string().max(200).optional(),
  timestamp: z.union([z.string().max(64), z.number()]).optional(),
  respondentEmail: z.string().max(320).optional(),
  responses: z.unknown().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const limited = enforceWebhookRateLimit(request, "google-form");
    if (limited) {
      return limited;
    }

    const url = new URL(request.url);
    const workflowId = url.searchParams.get("workflowId");
    const token = getWebhookTokenFromRequest(request, url);

    if (!workflowId || !verifyWorkflowWebhookToken(workflowId, token)) {
      return webhookError("unauthorized");
    }

    const rawBody = await readBoundedBody(request);
    if (rawBody === null) {
      return webhookError("payload_too_large");
    }

    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
      include: {
        nodes: {
          where: { type: NodeType.GOOGLE_FORM_TRIGGER },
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
        googleForm: {
          formId: body.formId,
          formTitle: body.formTitle,
          responseId: body.responseId,
          timestamp: body.timestamp,
          respondentEmail: body.respondentEmail,
          responses: body.responses,
          raw: body,
        },
      },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    logWebhookFailure("Google form", error);
    return webhookError("internal_error");
  }
}

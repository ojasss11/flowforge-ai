import type { ReactFlowInstance } from "@xyflow/react";
import { createId } from "@paralleldrive/cuid2";
import {
  nodeCatalog,
  type AddableNodeType,
} from "@/config/node-catalog";
import { GEMINI_DEFAULT_MODEL } from "@/features/executions/components/gemini/dialog";
import { OPENAI_DEFAULT_MODEL } from "@/features/executions/components/openai/dialog";
import { ANTHROPIC_DEFAULT_MODEL } from "@/features/executions/components/anthropic/dialog";
import { NodeType } from "@/generated/prisma";

const TRIGGER_TYPES = new Set<NodeType>([
  NodeType.MANUAL_TRIGGER,
  NodeType.GOOGLE_FORM_TRIGGER,
  NodeType.STRIPE_TRIGGER,
]);

const AI_TYPES = new Set<NodeType>([
  NodeType.GEMINI,
  NodeType.OPENAI,
  NodeType.ANTHROPIC,
]);

export type CanvasAuditFinding = {
  severity: "error" | "warning" | "info";
  title: string;
  detail: string;
  fix: string;
  suggestedNodeType?: AddableNodeType;
};

export type CanvasAuditResult = {
  markdown: string;
  findings: CanvasAuditFinding[];
  suggestedNodeTypes: AddableNodeType[];
};

export const isWorkflowEditorRoute = (pathname: string) =>
  /^\/workflows\/[^/]+$/.test(pathname);

export const isAddableNodeType = (value: string): value is AddableNodeType =>
  value in nodeCatalog;

export const getDefaultNodeData = (
  type: AddableNodeType,
): Record<string, unknown> => {
  switch (type) {
    case NodeType.GEMINI:
      return {
        variableName: "geminiResponse",
        credentialId: "",
        model: GEMINI_DEFAULT_MODEL,
        systemPrompt: "You are a helpful assistant.",
        userPrompt: "",
      };
    case NodeType.OPENAI:
      return {
        variableName: "openAiResponse",
        credentialId: "",
        model: OPENAI_DEFAULT_MODEL,
        systemPrompt: "You are a helpful assistant.",
        userPrompt: "",
      };
    case NodeType.ANTHROPIC:
      return {
        variableName: "anthropicResponse",
        credentialId: "",
        model: ANTHROPIC_DEFAULT_MODEL,
        systemPrompt: "You are a helpful assistant.",
        userPrompt: "",
      };
    case NodeType.HTTP_REQUEST:
      return {
        variableName: "httpResponse",
        endpoint: "",
        method: "GET",
        headers: [],
        body: "",
      };
    case NodeType.DISCORD:
      return {
        variableName: "discordMessage",
        webhookUrl: "",
        username: "FlowForge AI",
        content: "",
      };
    case NodeType.SLACK:
      return {
        variableName: "slackMessage",
        webhookUrl: "",
        content: "",
      };
    default:
      return {};
  }
};

export const addNodeToCanvas = (
  editor: ReactFlowInstance,
  nodeType: AddableNodeType,
  markDirty: (dirty: boolean) => void,
): { ok: true; nodeId: string } | { ok: false; error: string } => {
  const nodes = editor.getNodes();

  if (nodeType === NodeType.MANUAL_TRIGGER) {
    const hasManualTrigger = nodes.some(
      (node) => node.type === NodeType.MANUAL_TRIGGER,
    );

    if (hasManualTrigger) {
      return {
        ok: false,
        error: "Only one manual trigger is allowed per workflow.",
      };
    }
  }

  const position = editor.screenToFlowPosition({
    x: window.innerWidth / 2 + (Math.random() - 0.5) * 200,
    y: window.innerHeight / 2 + (Math.random() - 0.5) * 200,
  });

  const newNode = {
    id: createId(),
    type: nodeType,
    position,
    data: getDefaultNodeData(nodeType),
  };

  const hasInitialTrigger = nodes.some((node) => node.type === NodeType.INITIAL);

  editor.setNodes(hasInitialTrigger ? [newNode] : [...nodes, newNode]);
  markDirty(true);

  return { ok: true, nodeId: newNode.id };
};

const collectReachable = (
  startIds: string[],
  edges: ReturnType<ReactFlowInstance["getEdges"]>,
) => {
  const reachable = new Set(startIds);
  const queue = [...startIds];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.source === current && !reachable.has(edge.target)) {
        reachable.add(edge.target);
        queue.push(edge.target);
      }
    }
  }

  return reachable;
};

const severityEmoji: Record<CanvasAuditFinding["severity"], string> = {
  error: "🔴",
  warning: "🟡",
  info: "🔵",
};

export const auditCanvas = (editor: ReactFlowInstance): CanvasAuditResult => {
  const allNodes = editor.getNodes();
  const edges = editor.getEdges();
  const nodes = allNodes.filter((node) => node.type !== NodeType.INITIAL);
  const findings: CanvasAuditFinding[] = [];
  const suggestedNodeTypes = new Set<AddableNodeType>();

  if (nodes.length === 0) {
    findings.push({
      severity: "info",
      title: "Blank canvas",
      detail: "There are no workflow nodes on the canvas yet.",
      fix: "Add a trigger to start the flow, or apply a starter template from Copilot.",
      suggestedNodeType: NodeType.MANUAL_TRIGGER,
    });
    suggestedNodeTypes.add(NodeType.MANUAL_TRIGGER);

    return {
      findings,
      suggestedNodeTypes: [...suggestedNodeTypes],
      markdown: formatAuditMarkdown(findings, nodes.length, edges.length),
    };
  }

  const triggerNodes = nodes.filter(
    (node) => node.type && TRIGGER_TYPES.has(node.type as NodeType),
  );

  if (triggerNodes.length === 0) {
    findings.push({
      severity: "error",
      title: "Missing trigger root",
      detail: "No trigger node starts this workflow.",
      fix: "Add a Manual, Google Form, or Stripe trigger as the entry point.",
      suggestedNodeType: NodeType.MANUAL_TRIGGER,
    });
    suggestedNodeTypes.add(NodeType.MANUAL_TRIGGER);
  }

  if (triggerNodes.length > 1) {
    findings.push({
      severity: "warning",
      title: "Multiple triggers",
      detail: `${triggerNodes.length} trigger nodes are present — only one execution path will run per event.`,
      fix: "Consider splitting into separate workflows or removing extra triggers.",
    });
  }

  for (const node of nodes) {
    const incoming = edges.filter((edge) => edge.target === node.id);
    const outgoing = edges.filter((edge) => edge.source === node.id);
    const isTrigger = node.type && TRIGGER_TYPES.has(node.type as NodeType);
    const label =
      (node.type && nodeCatalog[node.type as AddableNodeType]?.label) ||
      node.type ||
      "Node";

    if (incoming.length === 0 && outgoing.length === 0 && nodes.length > 1) {
      findings.push({
        severity: "warning",
        title: `Disconnected: ${label}`,
        detail: `"${label}" has no incoming or outgoing connections.`,
        fix: "Connect it to the workflow chain or remove it if unused.",
      });
    }

    if (
      !isTrigger &&
      incoming.length === 0 &&
      outgoing.length > 0 &&
      triggerNodes.length > 0
    ) {
      findings.push({
        severity: "warning",
        title: `Floating branch: ${label}`,
        detail: `"${label}" has outputs but no inputs — it won't receive upstream data.`,
        fix: "Wire an upstream node into this step.",
      });
    }

    if (node.type && AI_TYPES.has(node.type as NodeType)) {
      const data = (node.data ?? {}) as Record<string, unknown>;
      const nodeLabel = nodeCatalog[node.type as AddableNodeType]?.label ?? label;

      if (!data.credentialId) {
        findings.push({
          severity: "error",
          title: `Missing credential: ${nodeLabel}`,
          detail: `"${nodeLabel}" has no API credential selected.`,
          fix: "Open Credentials, add a provider key, then select it in the node dialog.",
        });
      }

      if (!data.userPrompt || String(data.userPrompt).trim() === "") {
        findings.push({
          severity: "warning",
          title: `Empty prompt: ${nodeLabel}`,
          detail: `"${nodeLabel}" is missing a user prompt.`,
          fix: "Add a prompt with Handlebars variables like `{{json upstream}}`.",
        });
      }

      if (!data.variableName || String(data.variableName).trim() === "") {
        findings.push({
          severity: "warning",
          title: `Missing variable name: ${nodeLabel}`,
          detail: `"${nodeLabel}" needs a variable name for downstream nodes.`,
          fix: "Set a variable name (e.g. `summary`) in the node configuration.",
        });
      }
    }

    if (node.type === NodeType.HTTP_REQUEST) {
      const data = (node.data ?? {}) as Record<string, unknown>;
      if (!data.endpoint || String(data.endpoint).trim() === "") {
        findings.push({
          severity: "warning",
          title: "HTTP Request missing URL",
          detail: "An HTTP Request node has no endpoint configured.",
          fix: "Set the request URL and method in the node dialog.",
        });
      }
    }

    if (node.type === NodeType.DISCORD || node.type === NodeType.SLACK) {
      const data = (node.data ?? {}) as Record<string, unknown>;
      if (!data.webhookUrl || String(data.webhookUrl).trim() === "") {
        const channel = node.type === NodeType.DISCORD ? "Discord" : "Slack";
        findings.push({
          severity: "warning",
          title: `${channel} webhook missing`,
          detail: `A ${channel} node has no webhook URL.`,
          fix: `Paste your ${channel} webhook URL in the node configuration.`,
        });
      }
    }
  }

  if (triggerNodes.length > 0) {
    const reachable = collectReachable(
      triggerNodes.map((node) => node.id),
      edges,
    );

    for (const node of nodes) {
      if (node.type && TRIGGER_TYPES.has(node.type as NodeType)) {
        continue;
      }

      if (!reachable.has(node.id)) {
        const label =
          (node.type && nodeCatalog[node.type as AddableNodeType]?.label) ||
          node.type ||
          "Node";
        findings.push({
          severity: "error",
          title: `Unreachable: ${label}`,
          detail: `"${label}" is not connected downstream from any trigger.`,
          fix: "Connect it to the main workflow path starting from your trigger.",
        });
      }
    }
  }

  for (const finding of findings) {
    if (finding.suggestedNodeType) {
      suggestedNodeTypes.add(finding.suggestedNodeType);
    }
  }

  if (findings.length === 0) {
    findings.push({
      severity: "info",
      title: "Canvas looks healthy",
      detail: `${nodes.length} nodes and ${edges.length} connections — triggers, wiring, and key configs check out.`,
      fix: "Save your workflow and run it from the editor when ready.",
    });
  }

  return {
    findings,
    suggestedNodeTypes: [...suggestedNodeTypes],
    markdown: formatAuditMarkdown(findings, nodes.length, edges.length),
  };
};

const formatAuditMarkdown = (
  findings: CanvasAuditFinding[],
  nodeCount: number,
  edgeCount: number,
) => {
  const lines = [
    "🔍 **Canvas audit complete**",
    "",
    `Scanned **${nodeCount}** nodes and **${edgeCount}** connections.`,
    "",
    "**Findings**",
  ];

  for (const finding of findings) {
    lines.push(
      `- ${severityEmoji[finding.severity]} **${finding.title}** — ${finding.detail}`,
    );
    lines.push(`  - 💡 Fix: ${finding.fix}`);
  }

  lines.push("");
  lines.push(
    "Use the **+ Add to Canvas** buttons below to apply suggested nodes instantly.",
  );

  return lines.join("\n");
};

export const CANVAS_AUDIT_CHIP = {
  id: "chips.audit-canvas",
  label: "🔍 Audit My Canvas",
  question: "🔍 Audit My Canvas",
} as const;

export const getNodeLabel = (type: AddableNodeType) =>
  nodeCatalog[type]?.label ?? type;

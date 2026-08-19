import { NodeType } from "@/generated/prisma";

export const WORKFLOW_TEMPLATE_IDS = [
  "ai-quick-summarizer",
  "smart-webhook-responder",
] as const;

export type WorkflowTemplateId = (typeof WORKFLOW_TEMPLATE_IDS)[number];

export type WorkflowTemplateNode = {
  /** Stable key used to wire edges before real node ids are generated. */
  key: string;
  type: NodeType;
  position: { x: number; y: number };
  data: Record<string, unknown>;
};

export type WorkflowTemplate = {
  id: WorkflowTemplateId;
  name: string;
  description: string;
  /** Setup the user still has to complete after applying the template. */
  requirements: string[];
  nodes: WorkflowTemplateNode[];
  edges: { from: string; to: string }[];
};

const GEMINI_MODEL = "gemini-2.0-flash";
const COLUMN_WIDTH = 360;

const column = (index: number) => ({ x: index * COLUMN_WIDTH, y: 0 });

export const workflowTemplates: readonly WorkflowTemplate[] = [
  {
    id: "ai-quick-summarizer",
    name: "AI Quick Summarizer",
    description:
      "Fetch any JSON endpoint and let Gemini turn the response into a short, readable summary. Run it from the editor with one click.",
    requirements: ["A Gemini credential"],
    nodes: [
      {
        key: "trigger",
        type: NodeType.MANUAL_TRIGGER,
        position: column(0),
        data: {},
      },
      {
        key: "fetch",
        type: NodeType.HTTP_REQUEST,
        position: column(1),
        data: {
          variableName: "article",
          endpoint: "https://jsonplaceholder.typicode.com/posts/1",
          method: "GET",
          headers: [],
          body: "",
        },
      },
      {
        key: "summarize",
        type: NodeType.GEMINI,
        position: column(2),
        data: {
          variableName: "summary",
          credentialId: "",
          model: GEMINI_MODEL,
          systemPrompt:
            "You are a concise analyst. Reply with plain text only, no markdown headings.",
          userPrompt:
            "Summarize the content below in three short bullet points, then add a one-line takeaway.\n\n{{json article.httpResponse.data}}",
        },
      },
    ],
    edges: [
      { from: "trigger", to: "fetch" },
      { from: "fetch", to: "summarize" },
    ],
  },
  {
    id: "smart-webhook-responder",
    name: "Smart Webhook Responder",
    description:
      "Every Google Form submission is drafted into a friendly reply by Gemini and posted straight to your Discord channel.",
    requirements: ["A Gemini credential", "A Discord webhook URL"],
    nodes: [
      {
        key: "trigger",
        type: NodeType.GOOGLE_FORM_TRIGGER,
        position: column(0),
        data: {},
      },
      {
        key: "draft",
        type: NodeType.GEMINI,
        position: column(1),
        data: {
          variableName: "reply",
          credentialId: "",
          model: GEMINI_MODEL,
          systemPrompt:
            "You write short, warm support replies. Keep responses under 80 words.",
          userPrompt:
            "A form submission just arrived:\n\n{{json googleForm.responses}}\n\nDraft a friendly reply that acknowledges the request and states the next step.",
        },
      },
      {
        key: "notify",
        type: NodeType.DISCORD,
        position: column(2),
        data: {
          variableName: "notification",
          webhookUrl: "",
          username: "FlowForge AI",
          content:
            "New submission from {{fallback googleForm.respondentEmail \"an anonymous visitor\"}}\n\n{{reply.text}}",
        },
      },
    ],
    edges: [
      { from: "trigger", to: "draft" },
      { from: "draft", to: "notify" },
    ],
  },
];

export const getWorkflowTemplate = (id: WorkflowTemplateId) => {
  const template = workflowTemplates.find((entry) => entry.id === id);

  if (!template) {
    throw new Error(`Unknown workflow template: ${id}`);
  }

  return template;
};

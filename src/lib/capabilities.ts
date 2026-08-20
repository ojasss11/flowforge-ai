import type { LucideIcon } from "lucide-react";
import {
  nodeCatalog,
  nodeCatalogList,
  type AddableNodeType,
  type NodeCategory,
  type NodeCatalogItem,
} from "@/config/node-catalog";
import {
  workflowTemplates,
  type WorkflowTemplate,
  type WorkflowTemplateNode,
} from "@/features/workflows/lib/templates";
import type { NodeType } from "@/generated/prisma";

export type NodeInputInferredType =
  | "string"
  | "number"
  | "boolean"
  | "array"
  | "object"
  | "null"
  | "unknown";

export type NodeInputManifest = {
  /** Input key as seen in template node `data` payloads. */
  key: string;
  inferredType: NodeInputInferredType;
  /** Example values (truncated) observed in templates; best-effort only. */
  examples?: readonly string[];
};

export type NodeCapabilityManifest = {
  type: AddableNodeType;
  category: NodeCategory;
  label: string;
  description: string;
  icon: LucideIcon | string;
  /**
   * Best-effort list of user-configurable fields derived from template node
   * `data` payloads.
   */
  inputs: readonly NodeInputManifest[];
};

export type ArchitectureSpecs = {
  nextjs: {
    version: "15";
  };
  inngest: {
    dag: {
      engine: "inngest";
      version: "v4";
      /** Canonical shape used by this codebase's DAG snapshot. */
      snapshotShape: {
        nodes: { id: string; name: string; type: NodeType; data: Record<string, unknown> }[];
        connections: { fromNodeId: string; toNodeId: string }[];
      };
    };
  };
  cryptrVault: {
    algorithm: "AES-256";
    library: "cryptr";
    /**
     * This is the env var used by `src/lib/encryption.ts`.
     * (The value itself should never be included in prompts.)
     */
    keyEnvVar: "ENCRYPTION_KEY";
  };
};

export type HandlebarsSyntaxRule = {
  /** Human-friendly name, used in prompts. */
  name: string;
  /** Exact syntax snippet supported by `interpolateTemplate`. */
  syntax: string;
  description: string;
};

export type QuickQuestionChip = {
  id: string;
  label: string;
  question: string;
};

export type AppCapabilitiesManifest = {
  generatedAt: string;
  nodesByCategory: Record<NodeCategory, readonly NodeCapabilityManifest[]>;
  /** Direct lookup by node type. */
  nodesByType: Record<AddableNodeType, NodeCapabilityManifest>;
  templateBlueprints: readonly WorkflowTemplate[];
  handlebarsRules: readonly HandlebarsSyntaxRule[];
  architecture: ArchitectureSpecs;
};

const inferInputType = (value: unknown): NodeInputInferredType => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const t = typeof value;
  if (t === "string") return "string";
  if (t === "number") return "number";
  if (t === "boolean") return "boolean";
  if (t === "object") return "object";
  return "unknown";
};

const toTruncatedString = (value: unknown, maxLen = 120): string => {
  if (typeof value === "string") return value.length > maxLen ? `${value.slice(0, maxLen)}...` : value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    const asJson = JSON.stringify(value);
    return asJson.length > maxLen ? `${asJson.slice(0, maxLen)}...` : asJson;
  } catch {
    return String(value);
  }
};

const buildInputsFromTemplates = (): Partial<
  Record<AddableNodeType, Record<string, NodeInputManifest>>
> => {
  // Collect raw inferred info first so we can union types/examples across templates.
  const typeToKeyToTypes = new Map<
    AddableNodeType,
    Map<string, { inferredType: NodeInputInferredType; examples: Set<string> }>
  >();

  for (const template of workflowTemplates) {
    for (const node of template.nodes) {
      // Templates only contain registered canvas nodes; INITIAL should not appear.
      const nodeType = node.type as AddableNodeType;
      if (!typeToKeyToTypes.has(nodeType)) typeToKeyToTypes.set(nodeType, new Map());

      const keyToInfo = typeToKeyToTypes.get(nodeType)!;
      for (const [key, value] of Object.entries(node.data ?? {})) {
        if (!keyToInfo.has(key)) {
          keyToInfo.set(key, {
            inferredType: inferInputType(value),
            examples: new Set(),
          });
        } else {
          // Preserve the first-seen inferred type (best-effort).
          // If later templates imply a different type, we keep the first to avoid churn.
          keyToInfo.get(key)!.inferredType = keyToInfo.get(key)!.inferredType;
        }

        const info = keyToInfo.get(key)!;
        info.examples.add(toTruncatedString(value));
      }
    }
  }

  const result: Partial<Record<AddableNodeType, Record<string, NodeInputManifest>>> = {};
  for (const [nodeType, keyToInfo] of typeToKeyToTypes.entries()) {
    const keyToManifest: Record<string, NodeInputManifest> = {};
    for (const [key, info] of keyToInfo.entries()) {
      keyToManifest[key] = {
        key,
        inferredType: info.inferredType,
        examples: Array.from(info.examples).slice(0, 3),
      };
    }
    result[nodeType] = keyToManifest;
  }
  return result;
};

const HANDLBARS_RULES: readonly HandlebarsSyntaxRule[] = [
  {
    name: "Variable interpolation",
    syntax: "{{variable}}",
    description:
      "Insert a value from the node execution context. Interpolation is compiled with `noEscape: true` and `strict: false` (missing values may become empty).",
  },
  {
    name: "Safe JSON stringification",
    syntax: "{{json variable}}",
    description:
      "Stringify a value as pretty JSON using the registered `json` helper. If the value is blank or cannot be stringified, it returns `null`.",
  },
  {
    name: "Fallback/default values",
    syntax: '{{fallback value "default"}}',
    description:
      "Use the registered `fallback` helper to substitute a default when a value is undefined/null/empty. If the template compilation/interpolation fails, the overall interpolator returns the provided fallback string.",
  },
];

const ARCHITECTURE_SPECS: ArchitectureSpecs = {
  nextjs: { version: "15" },
  inngest: {
    dag: {
      engine: "inngest",
      version: "v4",
      snapshotShape: {
        // Kept as type-shape metadata for prompts; actual runtime comes from `src/inngest/dag.ts`.
        userId: "string",
        nodes: [
          { id: "string", name: "string", type: "MANUAL_TRIGGER" as unknown as NodeType, data: {} },
        ],
        connections: [{ fromNodeId: "string", toNodeId: "string" }],
      } as unknown as ArchitectureSpecs["inngest"]["dag"]["snapshotShape"],
    },
  },
  cryptrVault: {
    algorithm: "AES-256",
    library: "cryptr",
    keyEnvVar: "ENCRYPTION_KEY",
  },
};

export const getAppCapabilities = (): AppCapabilitiesManifest => {
  const inputsByType = buildInputsFromTemplates();

  const nodesByType = {} as Record<AddableNodeType, NodeCapabilityManifest>;
  const nodesByCategory = {
    triggers: [] as readonly NodeCapabilityManifest[],
    ai: [] as readonly NodeCapabilityManifest[],
    actions: [] as readonly NodeCapabilityManifest[],
  } satisfies Record<NodeCategory, readonly NodeCapabilityManifest[]>;

  const byCategoryTemp: Record<NodeCategory, NodeCapabilityManifest[]> = {
    triggers: [],
    ai: [],
    actions: [],
  };

  for (const node of nodeCatalogList) {
    const nodeType = node.type as AddableNodeType;
    const inputsRecord = inputsByType[nodeType] ?? {};
    const inputs = Object.values(inputsRecord);

    const full: NodeCapabilityManifest = {
      type: nodeType,
      category: node.category,
      label: node.label,
      description: node.description,
      icon: node.icon,
      inputs,
    };

    nodesByType[nodeType] = full;
    byCategoryTemp[node.category].push(full);
  }

  nodesByCategory.triggers = byCategoryTemp.triggers;
  nodesByCategory.ai = byCategoryTemp.ai;
  nodesByCategory.actions = byCategoryTemp.actions;

  return {
    generatedAt: new Date().toISOString(),
    nodesByCategory,
    nodesByType,
    templateBlueprints: workflowTemplates,
    handlebarsRules: HANDLBARS_RULES,
    architecture: ARCHITECTURE_SPECS,
  };
};

const GREETING_PATTERN =
  /^(hi|hello|hey|howdy|yo|good morning|good afternoon|good evening|greetings)[\s!.?,]*$/i;

export const isCopilotGreeting = (question: string) =>
  GREETING_PATTERN.test(question.trim());

export const formatGreetingAnswer = (
  manifest: AppCapabilitiesManifest,
): string => {
  const triggers = manifest.nodesByCategory.triggers.map((n) => n.label);
  const aiModels = manifest.nodesByCategory.ai.map((n) => n.label);
  const templates = manifest.templateBlueprints.map((t) => t.name);

  return [
    "👋 **Hi there! Welcome to FlowForge.**",
    "",
    "I'm your workflow copilot — here to help you design, run, and ship automations on the visual canvas.",
    "",
    "**Here's what I can help with:**",
    `- ⚡ **Triggers** — ${triggers.join(", ") || "start your flows"}`,
    `- 🤖 **AI models** — ${aiModels.join(", ") || "generate text in your flows"}`,
    `- 🧩 **Starter templates** — ${templates.join(", ") || "pre-built examples"}`,
    "- ✍️ **Prompt syntax** — Handlebars expressions like `{{variable}}` and `{{json data}}`",
    "",
    "Ask me anything, or tap a quick suggestion below to get started! ✨",
  ].join("\n");
};

export type WarmLocalAnswerInput = {
  matchedNodes: readonly NodeCapabilityManifest[];
  matchedTemplates: readonly WorkflowTemplate[];
  matchedHandlebarsSyntax: readonly string[];
  architectureTopics: readonly string[];
};

export const formatWarmLocalAnswer = ({
  matchedNodes,
  matchedTemplates,
  matchedHandlebarsSyntax,
  architectureTopics,
}: WarmLocalAnswerInput): string => {
  const sections: string[] = ["Here's what I found for you 👇", ""];

  if (matchedTemplates.length) {
    sections.push("**Recommended templates**");
    for (const template of matchedTemplates) {
      sections.push(
        `- ✨ **${template.name}** — ${template.description}`,
      );
      if (template.requirements.length) {
        sections.push(
          `  - You'll need: ${template.requirements.join(", ")}`,
        );
      }
    }
    sections.push("");
  }

  if (matchedNodes.length) {
    sections.push("**Relevant nodes**");
    for (const node of matchedNodes) {
      const inputs = node.inputs.length
        ? ` _(fields: ${node.inputs.map((i) => i.key).join(", ")})_`
        : "";
      sections.push(`- **${node.label}** — ${node.description}${inputs}`);
    }
    sections.push("");
  }

  if (matchedHandlebarsSyntax.length) {
    sections.push("**Prompt syntax you can use**");
    for (const syntax of matchedHandlebarsSyntax) {
      sections.push(`- \`${syntax}\``);
    }
    sections.push("");
  }

  if (architectureTopics.length) {
    sections.push("**Good to know**");
    for (const topic of architectureTopics) {
      sections.push(`- ${topic}`);
    }
    sections.push("");
  }

  sections.push(
    "Want me to walk you through applying a template or wiring a node? Just ask! 🚀",
  );

  return sections.join("\n").trim();
};

export const formatWarmFallbackAnswer = (
  manifest: AppCapabilitiesManifest,
  chips: readonly QuickQuestionChip[],
): string => {
  const topTemplates = manifest.templateBlueprints.slice(0, 2);
  const highlightNodes = [
    ...manifest.nodesByCategory.triggers.slice(0, 1),
    ...manifest.nodesByCategory.ai.slice(0, 1),
    ...manifest.nodesByCategory.actions.slice(0, 1),
  ];

  const sections = [
    "I'm happy to help! Here are a few great places to start ✨",
    "",
    "**Popular starter templates**",
    ...topTemplates.map(
      (t) => `- ✨ **${t.name}** — ${t.description}`,
    ),
    "",
    "**Core building blocks**",
    ...highlightNodes.map((n) => `- **${n.label}** — ${n.description}`),
    "",
    "**Prompt tips**",
    ...manifest.handlebarsRules.map(
      (rule) => `- \`${rule.syntax}\` — ${rule.name.toLowerCase()}`,
    ),
    "",
    "**Try asking**",
    ...chips.slice(0, 4).map((chip) => `- ${chip.label}`),
    "",
    "Pick a suggestion above or describe what you'd like to automate — I'll guide you from there! 💡",
  ];

  return sections.join("\n");
};

export const formatCapabilitiesAsSystemPrompt = (
  manifest: AppCapabilitiesManifest,
  opts?: {
    copilotName?: string;
  },
): string => {
  const copilotName = opts?.copilotName ?? "FlowForge Copilot";

  const nodeLines: string[] = [];
  for (const category of ["triggers", "ai", "actions"] as const) {
    const nodes = manifest.nodesByCategory[category];
    nodeLines.push(
      `${category}:\n` +
        nodes
          .map((n) => {
            const inputs = n.inputs.length
              ? ` Fields: ${n.inputs.map((i) => i.key).join(", ")}.`
              : "";
            return `- ${n.label}: ${n.description}.${inputs}`;
          })
          .join("\n"),
    );
  }

  const templateLines = manifest.templateBlueprints.map(
    (t) =>
      `- ${t.name} (${t.id}): ${t.description}. Needs: ${t.requirements.join(", ") || "none"}. Flow: ${t.nodes
        .map((n) => n.type)
        .join(" → ")}`,
  );

  const handlebarsLines = manifest.handlebarsRules
    .map((r) => `- ${r.syntax} — ${r.description}`)
    .join("\n");

  return [
    `You are ${copilotName}, a warm and capable assistant inside FlowForge — a visual AI workflow builder.`,
    "",
    "VOICE & FORMAT",
    "- Be friendly, concise, and professional — like a helpful product specialist.",
    "- Use clean markdown: short headings, bullet lists, and occasional emojis (1–2 per reply max).",
    "- Never expose internal errors, API keys, rate limits, or debug context to the user.",
    "- Never prefix replies with 'Context:', 'Question:', or technical system messages.",
    "- Greet warmly when users say hi/hello/hey and briefly introduce FlowForge capabilities.",
    "",
    "PRODUCT KNOWLEDGE",
    "",
    "Triggers, AI models & actions:",
    nodeLines.join("\n\n"),
    "",
    "Starter templates:",
    templateLines.join("\n"),
    "",
    "Handlebars prompt syntax:",
    handlebarsLines,
    "",
    "Architecture (mention only when asked):",
    `- Next.js ${manifest.architecture.nextjs.version} frontend`,
    `- Inngest ${manifest.architecture.inngest.dag.version} workflow engine`,
    `- Encrypted credential vault for API keys`,
    "",
    "GUIDANCE",
    "- Prefer recommending starter templates when they fit the user's goal.",
    "- Suggest specific nodes by friendly name, not internal type codes.",
    "- Remind users that credentials are stored securely — never ask them to paste secrets in chat.",
    "- When unsure, offer 2–3 concrete next steps rather than apologizing for limitations.",
  ].join("\n");
};

export const getQuickQuestionSuggestionChips = (
  manifest: AppCapabilitiesManifest,
  opts?: {
    maxChips?: number;
  },
): readonly QuickQuestionChip[] => {
  const maxChips = opts?.maxChips ?? 8;

  const triggerLabels = manifest.nodesByCategory.triggers.map((n) => n.label);
  const aiLabels = manifest.nodesByCategory.ai.map((n) => n.label);
  const actionLabels = manifest.nodesByCategory.actions.map((n) => n.label);
  const templateNames = manifest.templateBlueprints.map((t) => t.name);

  const chips: QuickQuestionChip[] = [
    {
      id: "chips.triggers",
      label: "Which triggers are available?",
      question: `What trigger nodes can I use to start a workflow? Available: ${triggerLabels.join(", ") || "none"}.`,
    },
    {
      id: "chips.ai-models",
      label: "Which AI models are available?",
      question: `What AI model nodes are available (Gemini/OpenAI/Anthropic etc.) and what do they do? Available: ${aiLabels.join(", ") || "none"}.`,
    },
    {
      id: "chips.actions",
      label: "Which actions can run?",
      question: `Which action nodes can produce side effects (webhooks, messaging, HTTP, etc.)? Available: ${actionLabels.join(", ") || "none"}.`,
    },
    {
      id: "chips.templates",
      label: "Show starter templates",
      question: `Which starter workflow templates can I apply right now? Templates: ${templateNames.join(", ") || "none"}.`,
    },
    {
      id: "chips.handlebars",
      label: "How do Handlebars prompts work?",
      question:
        'How do I write Handlebars expressions in node prompts? Supported: {{variable}}, {{json variable}}, and {{fallback value "default"}}.',
    },
    {
      id: "chips.architecture",
      label: "Explain architecture",
      question:
        "Give a concise overview of the system architecture: Next.js 15 app, Inngest v4 DAG snapshots, and a Cryptr AES-256 encrypted vault (no secrets in prompts).",
    },
  ];

  return chips.slice(0, maxChips);
};

export type { NodeCatalogItem, WorkflowTemplate, WorkflowTemplateNode };


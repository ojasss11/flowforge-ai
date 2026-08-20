import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import z from "zod";
import {
  createTRPCRouter,
  protectedProcedure,
} from "@/trpc/init";
import {
  formatCapabilitiesAsSystemPrompt,
  formatGreetingAnswer,
  formatWarmFallbackAnswer,
  formatWarmLocalAnswer,
  getAppCapabilities,
  getQuickQuestionSuggestionChips,
  isCopilotGreeting,
  type AppCapabilitiesManifest,
  type NodeCapabilityManifest,
  type WorkflowTemplate,
} from "@/lib/capabilities";

const GEMINI_MODEL = "gemini-2.0-flash";

const askInputSchema = z.object({
  question: z.string().max(500),
  currentRoute: z.string().optional(),
  canvasContext: z
    .object({
      nodeCount: z.number().optional(),
      nodeTypes: z.array(z.string()).optional(),
      isExecuting: z.boolean().optional(),
    })
    .optional(),
});

const answerSourceSchema = z.enum(["local", "gemini", "fallback"]);

const fallbackReasonSchema = z.enum([
  "no_api_key",
  "rate_limited",
  "provider_error",
  "unmatched",
]);

type AskInput = z.infer<typeof askInputSchema>;

type LocalKnowledgeMatch = {
  answer: string;
  matchedNodes: NodeCapabilityManifest[];
  matchedTemplates: WorkflowTemplate[];
  matchedHandlebarsSyntax: string[];
  architectureTopics: string[];
};

const normalize = (value: string) => value.toLowerCase().trim();

const tokenize = (value: string) =>
  Array.from(
    new Set(
      normalize(value)
        .split(/[^a-z0-9]+/i)
        .map((token) => token.trim())
        .filter((token) => token.length >= 2),
    ),
  );

const includesAny = (haystack: string, needles: readonly string[]) =>
  needles.some((needle) => haystack.includes(needle));

const buildInternalContext = (input: AskInput) => {
  const parts: string[] = [];

  if (input.currentRoute) {
    parts.push(`Route: ${input.currentRoute}`);
  }

  if (input.canvasContext) {
    if (typeof input.canvasContext.nodeCount === "number") {
      parts.push(`Canvas nodes: ${input.canvasContext.nodeCount}`);
    }
    if (input.canvasContext.nodeTypes?.length) {
      parts.push(`Node types on canvas: ${input.canvasContext.nodeTypes.join(", ")}`);
    }
    if (typeof input.canvasContext.isExecuting === "boolean") {
      parts.push(`Executing: ${input.canvasContext.isExecuting}`);
    }
  }

  return parts.join("\n");
};

const matchLocalKnowledge = (
  manifest: AppCapabilitiesManifest,
  input: AskInput,
): LocalKnowledgeMatch | null => {
  const normalizedQuestion = normalize(input.question);
  const questionTokens = tokenize(input.question);

  const matchedNodes = Object.values(manifest.nodesByType)
    .map((node) => {
      const corpus = normalize(
        [
          node.type,
          node.label,
          node.description,
          node.category,
          ...node.inputs.map((inputEntry) => inputEntry.key),
        ].join(" "),
      );

      let score = 0;
      for (const token of questionTokens) {
        if (corpus.includes(token)) score += 1;
      }
      if (normalizedQuestion.includes(normalize(node.label))) score += 3;
      if (normalizedQuestion.includes(normalize(node.type))) score += 2;
      if (
        node.category === "triggers" &&
        includesAny(normalizedQuestion, ["trigger", "start", "webhook"])
      ) {
        score += 1;
      }
      if (
        node.category === "ai" &&
        includesAny(normalizedQuestion, [
          "ai",
          "model",
          "prompt",
          "gemini",
          "openai",
          "anthropic",
          "claude",
        ])
      ) {
        score += 1;
      }
      if (
        node.category === "actions" &&
        includesAny(normalizedQuestion, [
          "action",
          "send",
          "post",
          "http",
          "request",
          "discord",
          "slack",
        ])
      ) {
        score += 1;
      }

      return { node, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.node);

  const matchedTemplates = manifest.templateBlueprints
    .map((template) => {
      const corpus = normalize(
        [
          template.id,
          template.name,
          template.description,
          ...template.requirements,
          ...template.nodes.map((node) => node.type),
        ].join(" "),
      );

      let score = 0;
      for (const token of questionTokens) {
        if (corpus.includes(token)) score += 1;
      }
      if (normalizedQuestion.includes(normalize(template.name))) score += 3;
      if (
        includesAny(normalizedQuestion, [
          "template",
          "starter",
          "example",
          "blueprint",
        ])
      ) {
        score += 1;
      }

      return { template, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.template);

  const matchedHandlebarsSyntax = manifest.handlebarsRules
    .filter((rule) => {
      const corpus = normalize(
        `${rule.name} ${rule.syntax} ${rule.description}`,
      );
      return (
        includesAny(normalizedQuestion, [
          "handlebars",
          "template",
          "prompt",
          "{{",
          "json",
          "fallback",
          "variable",
        ]) && questionTokens.some((token) => corpus.includes(token))
      );
    })
    .map((rule) => rule.syntax);

  const architectureTopics: string[] = [];
  if (
    includesAny(normalizedQuestion, ["next", "nextjs", "route", "app router"])
  ) {
    architectureTopics.push(
      `FlowForge runs on Next.js ${manifest.architecture.nextjs.version}.`,
    );
  }
  if (
    includesAny(normalizedQuestion, [
      "inngest",
      "dag",
      "workflow engine",
      "execution graph",
    ])
  ) {
    architectureTopics.push(
      "Workflows execute as a directed graph — each node runs in order via Inngest.",
    );
  }
  if (
    includesAny(normalizedQuestion, [
      "encrypt",
      "encryption",
      "secret",
      "vault",
      "credential",
    ])
  ) {
    architectureTopics.push(
      "API keys and secrets are encrypted at rest — add them once under Credentials.",
    );
  }

  if (
    !matchedNodes.length &&
    !matchedTemplates.length &&
    !matchedHandlebarsSyntax.length &&
    !architectureTopics.length
  ) {
    return null;
  }

  return {
    answer: formatWarmLocalAnswer({
      matchedNodes,
      matchedTemplates,
      matchedHandlebarsSyntax,
      architectureTopics,
    }),
    matchedNodes,
    matchedTemplates,
    matchedHandlebarsSyntax,
    architectureTopics,
  };
};

const isRateLimitError = (error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";

  return /429|rate limit|quota|too many requests/i.test(message);
};

const resolveGeminiApiKey = () =>
  process.env.GEMINI_API_KEY?.trim() ||
  process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ||
  "";

const askResponseSchema = z.object({
  source: answerSourceSchema,
  answer: z.string(),
  fallbackReason: fallbackReasonSchema.nullable(),
  suggestions: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      question: z.string(),
    }),
  ),
  matchedNodeTypes: z.array(z.string()),
  matchedTemplateIds: z.array(z.string()),
  systemPrompt: z.string(),
});

export const copilotRouter = createTRPCRouter({
  ask: protectedProcedure
    .input(askInputSchema)
    .output(askResponseSchema)
    .mutation(async ({ input }) => {
      const manifest = getAppCapabilities();
      const systemPrompt = formatCapabilitiesAsSystemPrompt(manifest);
      const suggestions = [
        ...getQuickQuestionSuggestionChips(manifest, {
          maxChips: 6,
        }),
      ];

      if (isCopilotGreeting(input.question)) {
        return {
          source: "local" as const,
          answer: formatGreetingAnswer(manifest),
          fallbackReason: null,
          suggestions,
          matchedNodeTypes: [],
          matchedTemplateIds: [],
          systemPrompt,
        };
      }

      const localMatch = matchLocalKnowledge(manifest, input);
      if (localMatch) {
        return {
          source: "local" as const,
          answer: localMatch.answer,
          fallbackReason: null,
          suggestions,
          matchedNodeTypes: localMatch.matchedNodes.map((node) => node.type),
          matchedTemplateIds: localMatch.matchedTemplates.map(
            (template) => template.id,
          ),
          systemPrompt,
        };
      }

      const apiKey = resolveGeminiApiKey();

      if (!apiKey) {
        return {
          source: "fallback" as const,
          answer: formatWarmFallbackAnswer(manifest, suggestions),
          fallbackReason: "no_api_key" as const,
          suggestions,
          matchedNodeTypes: [],
          matchedTemplateIds: [],
          systemPrompt,
        };
      }

      try {
        const google = createGoogleGenerativeAI({ apiKey });
        const internalContext = buildInternalContext(input);
        const prompt = [
          internalContext ? `[Internal context — do not repeat verbatim]\n${internalContext}` : null,
          `User message: ${input.question}`,
          "Reply in warm, helpful markdown with bullet points. Use 1–2 friendly emojis max. Recommend specific templates or nodes when relevant.",
        ]
          .filter(Boolean)
          .join("\n\n");

        const result = await generateText({
          model: google(GEMINI_MODEL),
          system: systemPrompt,
          prompt,
        });

        return {
          source: "gemini" as const,
          answer: result.text,
          fallbackReason: null,
          suggestions,
          matchedNodeTypes: [],
          matchedTemplateIds: [],
          systemPrompt,
        };
      } catch (error) {
        const fallbackReason = isRateLimitError(error)
          ? "rate_limited"
          : "provider_error";

        return {
          source: "fallback" as const,
          answer: formatWarmFallbackAnswer(manifest, suggestions),
          fallbackReason,
          suggestions,
          matchedNodeTypes: [],
          matchedTemplateIds: [],
          systemPrompt,
        };
      }
    }),
});

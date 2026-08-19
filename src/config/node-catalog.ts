import {
  GlobeIcon,
  MousePointerIcon,
  type LucideIcon,
} from "lucide-react";
import { NodeType } from "@/generated/prisma";

export type NodeCategory = "triggers" | "ai" | "actions";

export type AddableNodeType = Exclude<NodeType, typeof NodeType.INITIAL>;

export type NodeCatalogItem = {
  type: AddableNodeType;
  label: string;
  description: string;
  icon: LucideIcon | string;
  category: NodeCategory;
};

export const NODE_CATEGORIES: {
  id: NodeCategory;
  label: string;
}[] = [
  { id: "triggers", label: "Triggers" },
  { id: "ai", label: "AI Models" },
  { id: "actions", label: "Actions" },
];

/**
 * Addable nodes only. INITIAL is a canvas placeholder, not a palette item.
 * Missing a Prisma NodeType here is a type error.
 */
export const nodeCatalog: Record<AddableNodeType, NodeCatalogItem> = {
  [NodeType.MANUAL_TRIGGER]: {
    type: NodeType.MANUAL_TRIGGER,
    label: "Manual trigger",
    description: "Start this workflow with a button click in the editor",
    icon: MousePointerIcon,
    category: "triggers",
  },
  [NodeType.GOOGLE_FORM_TRIGGER]: {
    type: NodeType.GOOGLE_FORM_TRIGGER,
    label: "Google Form",
    description: "Run when a Google Form response is submitted",
    icon: "/logos/googleform.svg",
    category: "triggers",
  },
  [NodeType.STRIPE_TRIGGER]: {
    type: NodeType.STRIPE_TRIGGER,
    label: "Stripe event",
    description: "Run when a Stripe webhook event is received",
    icon: "/logos/stripe.svg",
    category: "triggers",
  },
  [NodeType.GEMINI]: {
    type: NodeType.GEMINI,
    label: "Gemini",
    description: "Generate text with Google Gemini",
    icon: "/logos/gemini.svg",
    category: "ai",
  },
  [NodeType.OPENAI]: {
    type: NodeType.OPENAI,
    label: "OpenAI",
    description: "Generate text with OpenAI models",
    icon: "/logos/openai.svg",
    category: "ai",
  },
  [NodeType.ANTHROPIC]: {
    type: NodeType.ANTHROPIC,
    label: "Anthropic",
    description: "Generate text with Claude models",
    icon: "/logos/anthropic.svg",
    category: "ai",
  },
  [NodeType.HTTP_REQUEST]: {
    type: NodeType.HTTP_REQUEST,
    label: "HTTP Request",
    description: "Call any HTTP endpoint with a method, URL, and body",
    icon: GlobeIcon,
    category: "actions",
  },
  [NodeType.DISCORD]: {
    type: NodeType.DISCORD,
    label: "Discord",
    description: "Send a message to a Discord webhook",
    icon: "/logos/discord.svg",
    category: "actions",
  },
  [NodeType.SLACK]: {
    type: NodeType.SLACK,
    label: "Slack",
    description: "Send a message to a Slack webhook",
    icon: "/logos/slack.svg",
    category: "actions",
  },
};

export const nodeCatalogList = Object.values(nodeCatalog);

export const getNodesByCategory = (category: NodeCategory) =>
  nodeCatalogList.filter((node) => node.category === category);

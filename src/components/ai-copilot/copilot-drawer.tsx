"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  getAppCapabilities,
  getQuickQuestionSuggestionChips,
} from "@/lib/capabilities";
import { useCreateWorkflowFromTemplate } from "@/features/workflows/hooks/use-workflows";
import type { AddableNodeType } from "@/config/node-catalog";
import { editorAtom } from "@/features/editor/store/atoms";
import { editorIsDirtyAtom } from "@/features/editor/store/atoms";
import { useAtomValue, useSetAtom } from "jotai";
import type { WorkflowTemplateId } from "@/features/workflows/lib/templates";
import { workflowTemplates } from "@/features/workflows/lib/templates";
import { NodeType } from "@/generated/prisma";
import { useTRPC } from "@/trpc/client";
import { createId } from "@paralleldrive/cuid2";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BotIcon,
  KeyRoundIcon,
  Loader2Icon,
  Maximize2Icon,
  MicIcon,
  MicOffIcon,
  PanelRightIcon,
  PictureInPicture2Icon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CANVAS_AUDIT_CHIP,
  addNodeToCanvas,
  auditCanvas,
  getNodeLabel,
  isAddableNodeType,
  isWorkflowEditorRoute,
} from "./canvas-actions";
import { TypewriterMarkdown } from "./typewriter-markdown";
import {
  type CopilotChatMessage,
  type CopilotLayoutMode,
  useCopilotChatHistory,
  useCopilotLayoutMode,
} from "./use-copilot-storage";
import { useSpeechInput } from "./use-speech-input";

type CanvasContext = {
  nodeCount?: number;
  nodeTypes?: string[];
  isExecuting?: boolean;
};

type CopilotDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentRoute: string;
  getCanvasContext: () => CanvasContext | undefined;
};

const SCROLL_THRESHOLD_PX = 72;

const layoutShellClass: Record<CopilotLayoutMode, string> = {
  floating:
    "right-6 bottom-20 w-[380px] max-w-[calc(100vw-3rem)] max-h-[580px] rounded-2xl",
  docked:
    "right-0 top-0 bottom-0 h-dvh w-96 max-w-[min(100vw,420px)] rounded-none rounded-l-2xl border-l border-y-0 border-r-0",
  fullscreen: "inset-6 md:inset-12 rounded-2xl",
};

const layoutOpenClass: Record<CopilotLayoutMode, string> = {
  floating: "translate-y-0 scale-100 opacity-100",
  docked: "translate-x-0 opacity-100",
  fullscreen: "translate-y-0 scale-100 opacity-100",
};

const layoutClosedClass: Record<CopilotLayoutMode, string> = {
  floating: "translate-y-3 scale-[0.98] opacity-0",
  docked: "translate-x-full opacity-0",
  fullscreen: "translate-y-2 scale-[0.97] opacity-0",
};

const LayoutControlButton = ({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Button
        type="button"
        variant={active ? "secondary" : "ghost"}
        size="icon-sm"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        className={cn(active && "bg-primary/10 text-primary")}
      >
        {children}
      </Button>
    </TooltipTrigger>
    <TooltipContent side="bottom">{label}</TooltipContent>
  </Tooltip>
);

const suggestionChips = getQuickQuestionSuggestionChips(getAppCapabilities(), {
  maxChips: 6,
});

const templateNameById = Object.fromEntries(
  workflowTemplates.map((template) => [template.id, template.name]),
) as Record<WorkflowTemplateId, string>;

const isTemplateId = (value: string): value is WorkflowTemplateId =>
  value in templateNameById;

const AI_NODE_TYPES = new Set<AddableNodeType>([
  NodeType.GEMINI,
  NodeType.OPENAI,
  NodeType.ANTHROPIC,
]);

const formatTime = (timestamp: number) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);

const CopilotMessageBubble = ({
  message,
  onApplyTemplate,
  onOpenCredentials,
  onAddNodeToCanvas,
  isApplyingTemplate,
  isOnCanvas,
  animateEntrance,
}: {
  message: CopilotChatMessage;
  onApplyTemplate: (templateId: WorkflowTemplateId) => void;
  onOpenCredentials: () => void;
  onAddNodeToCanvas: (nodeType: AddableNodeType) => void;
  isApplyingTemplate: boolean;
  isOnCanvas: boolean;
  animateEntrance: boolean;
}) => {
  const isUser = message.role === "user";

  const addableNodeTypes = (message.matchedNodeTypes ?? []).filter(
    isAddableNodeType,
  );

  return (
    <div
      className={cn(
        "flex w-full min-w-0 gap-2.5",
        isUser ? "justify-end pl-2" : "justify-start pr-2",
        !isUser &&
          animateEntrance &&
          "animate-in fade-in slide-in-from-bottom-2 duration-300",
      )}
    >
      {!isUser ? (
        <div className="mt-1.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <BotIcon className="size-3.5" />
        </div>
      ) : null}

      <div
        className={cn(
          "min-w-0 max-w-[88%] space-y-2.5 overflow-visible rounded-2xl px-4 py-3 shadow-sm",
          isUser
            ? "bg-primary text-primary-foreground"
            : "border border-white/15 bg-background/85 backdrop-blur-md",
        )}
      >
        {isUser ? (
          <p className="min-w-0 whitespace-pre-wrap break-words text-sm leading-relaxed [overflow-wrap:anywhere]">
            {message.content}
          </p>
        ) : (
          <div className="min-w-0 overflow-visible pr-0.5">
            <TypewriterMarkdown
              content={message.content}
              animate={animateEntrance}
            />
          </div>
        )}

        {!isUser && isOnCanvas && addableNodeTypes.length ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {addableNodeTypes.map((nodeType) => (
              <Button
                key={nodeType}
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-full px-2.5 text-xs"
                onClick={() => onAddNodeToCanvas(nodeType)}
              >
                <PlusIcon className="size-3" />
                Add {getNodeLabel(nodeType)} to Canvas
              </Button>
            ))}
          </div>
        ) : null}

        {!isUser && message.matchedTemplateIds?.length ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {message.matchedTemplateIds.map((templateId) =>
              isTemplateId(templateId) ? (
                <Button
                  key={templateId}
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 rounded-full px-2.5 text-xs"
                  disabled={isApplyingTemplate}
                  onClick={() => onApplyTemplate(templateId)}
                >
                  {isApplyingTemplate ? (
                    <Loader2Icon className="size-3 animate-spin" />
                  ) : (
                    <SparklesIcon className="size-3" />
                  )}
                  Apply Template: {templateNameById[templateId]}
                </Button>
              ) : null,
            )}
          </div>
        ) : null}

        {!isUser &&
        (message.content.toLowerCase().includes("credential") ||
          message.matchedTemplateIds?.length ||
          addableNodeTypes.some((type) => AI_NODE_TYPES.has(type))) ? (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 rounded-full px-2.5 text-xs"
              onClick={onOpenCredentials}
            >
              <KeyRoundIcon className="size-3" />
              Open Credentials
            </Button>
          </div>
        ) : null}

        <p
          className={cn(
            "pt-0.5 text-[10px]",
            isUser ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {formatTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
};

const LoadingSkeleton = () => (
  <div className="flex gap-2 pr-2">
    <Skeleton className="size-7 shrink-0 rounded-full" />
    <div className="w-full max-w-[85%] space-y-2 rounded-2xl border p-4">
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  </div>
);

export const CopilotDrawer = ({
  open,
  onOpenChange,
  currentRoute,
  getCanvasContext,
}: CopilotDrawerProps) => {
  const trpc = useTRPC();
  const router = useRouter();
  const viewportRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);
  const draftBaseRef = useRef("");
  const animatedIdsRef = useRef<Set<string>>(new Set());
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [animateMessageIds, setAnimateMessageIds] = useState<Set<string>>(
    () => new Set(),
  );
  const { messages, setMessages, clearMessages, hydrated } =
    useCopilotChatHistory();
  const { layoutMode, setLayoutMode } = useCopilotLayoutMode();
  const editor = useAtomValue(editorAtom);
  const setDirty = useSetAtom(editorIsDirtyAtom);
  const createFromTemplate = useCreateWorkflowFromTemplate();
  const isOnCanvas = isWorkflowEditorRoute(currentRoute) && Boolean(editor);

  const handleSpeechTranscript = useCallback(
    (transcript: string, isFinal: boolean) => {
      if (isFinal) {
        const next = `${draftBaseRef.current}${draftBaseRef.current ? " " : ""}${transcript}`.trim();
        draftBaseRef.current = next;
        setDraft(next.slice(0, 500));
        return;
      }

      const next = `${draftBaseRef.current}${draftBaseRef.current ? " " : ""}${transcript}`.trim();
      setDraft(next.slice(0, 500));
    },
    [],
  );

  const speech = useSpeechInput({
    onTranscript: handleSpeechTranscript,
    onError: (message) => toast.error(message),
  });

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    for (const message of messages) {
      animatedIdsRef.current.add(message.id);
    }
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    const newestAssistant = [...messages]
      .reverse()
      .find((message) => message.role === "assistant");

    if (!newestAssistant || animatedIdsRef.current.has(newestAssistant.id)) {
      return;
    }

    animatedIdsRef.current.add(newestAssistant.id);
    setAnimateMessageIds((previous) => {
      const next = new Set(previous);
      next.add(newestAssistant.id);
      return next;
    });
  }, [hydrated, messages]);

  const quickActionChips = useMemo(
    () =>
      isOnCanvas
        ? [CANVAS_AUDIT_CHIP, ...suggestionChips]
        : suggestionChips,
    [isOnCanvas],
  );

  const askMutation = useMutation(
    trpc.copilot.ask.mutationOptions({
      onError: (error) => {
        toast.error(
          error.message || "Something went wrong — please try again.",
        );
        setPendingQuestion(null);
      },
    }),
  );

  const getDistanceFromBottom = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return 0;
    }

    return viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    bottomAnchorRef.current?.scrollIntoView({ behavior, block: "end" });
    stickToBottomRef.current = true;
    setShowScrollButton(false);
  }, []);

  const handleViewportScroll = useCallback(() => {
    const distance = getDistanceFromBottom();
    const nearBottom = distance <= SCROLL_THRESHOLD_PX;

    stickToBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom);
  }, [getDistanceFromBottom]);

  useEffect(() => {
    if (!open) {
      speech.stop();
      return;
    }

    textareaRef.current?.focus();

    if (stickToBottomRef.current) {
      scrollToBottom(messages.length > 0 ? "smooth" : "auto");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to open/message length; speech.stop is stable enough for close cleanup
  }, [open, messages.length, askMutation.isPending, scrollToBottom]);

  const submitQuestion = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || askMutation.isPending) {
        return;
      }

      stickToBottomRef.current = true;
      speech.stop();
      draftBaseRef.current = "";

      const userMessage: CopilotChatMessage = {
        id: createId(),
        role: "user",
        content: trimmed,
        createdAt: Date.now(),
      };

      setMessages((previous) => [...previous, userMessage]);
      setDraft("");
      setPendingQuestion(trimmed);

      try {
        const response = await askMutation.mutateAsync({
          question: trimmed,
          currentRoute,
          canvasContext: getCanvasContext(),
        });

        const assistantMessage: CopilotChatMessage = {
          id: createId(),
          role: "assistant",
          content: response.answer,
          source: response.source,
          matchedTemplateIds: response.matchedTemplateIds,
          matchedNodeTypes: response.matchedNodeTypes,
          createdAt: Date.now(),
        };

        setMessages((previous) => [...previous, assistantMessage]);
      } finally {
        setPendingQuestion(null);
      }
    },
    [askMutation, currentRoute, getCanvasContext, setMessages, speech],
  );

  useEffect(() => {
    if (!open || !stickToBottomRef.current) {
      return;
    }

    scrollToBottom("smooth");
  }, [messages, askMutation.isPending, open, scrollToBottom]);

  const handleAddNodeToCanvas = useCallback(
    (nodeType: AddableNodeType) => {
      if (!editor) {
        toast.error("Open a workflow canvas to add nodes.");
        return;
      }

      const result = addNodeToCanvas(editor, nodeType, setDirty);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(`${getNodeLabel(nodeType)} added to canvas`);
    },
    [editor, setDirty],
  );

  const runCanvasAudit = useCallback(() => {
    if (!editor) {
      toast.error("Open a workflow canvas to run an audit.");
      return;
    }

    stickToBottomRef.current = true;

    const userMessage: CopilotChatMessage = {
      id: createId(),
      role: "user",
      content: CANVAS_AUDIT_CHIP.question,
      createdAt: Date.now(),
    };

    const audit = auditCanvas(editor);

    const assistantMessage: CopilotChatMessage = {
      id: createId(),
      role: "assistant",
      content: audit.markdown,
      source: "canvas-audit",
      matchedNodeTypes: audit.suggestedNodeTypes,
      createdAt: Date.now(),
    };

    setMessages((previous) => [...previous, userMessage, assistantMessage]);
  }, [editor, setMessages]);

  const handleQuickAction = useCallback(
    (chip: { id: string; label: string; question: string }) => {
      if (chip.id === CANVAS_AUDIT_CHIP.id) {
        runCanvasAudit();
        return;
      }

      void submitQuestion(chip.question);
    },
    [runCanvasAudit, submitQuestion],
  );

  const handleApplyTemplate = useCallback(
    (templateId: WorkflowTemplateId) => {
      createFromTemplate.mutate(
        { templateId },
        {
          onSuccess: (workflow) => {
            toast.success(`Applied "${workflow.name}"`);
            onOpenChange(false);
            router.push(`/workflows/${workflow.id}`);
          },
        },
      );
    },
    [createFromTemplate, onOpenChange, router],
  );

  const handleOpenCredentials = useCallback(() => {
    onOpenChange(false);
    router.push("/credentials");
  }, [onOpenChange, router]);

  const handleSubmit = useCallback(
    (event: React.FormEvent) => {
      event.preventDefault();
      void submitQuestion(draft);
    },
    [draft, submitQuestion],
  );

  const emptyState = useMemo(
    () =>
      hydrated &&
      messages.length === 0 &&
      !askMutation.isPending &&
      !pendingQuestion,
    [askMutation.isPending, hydrated, messages.length, pendingQuestion],
  );

  const isExpandedLayout =
    layoutMode === "docked" || layoutMode === "fullscreen";

  return (
    <div
      aria-hidden={!open}
      data-layout={layoutMode}
      className={cn(
        "fixed z-50 flex flex-col overflow-hidden border border-white/20 bg-background/85 shadow-2xl backdrop-blur-xl",
        "transition-[transform,opacity,width,height,inset,border-radius] duration-300 ease-out",
        layoutShellClass[layoutMode],
        open
          ? cn("pointer-events-auto", layoutOpenClass[layoutMode])
          : cn("pointer-events-none", layoutClosedClass[layoutMode]),
        isExpandedLayout && "h-auto max-h-none",
        layoutMode === "docked" && "h-dvh",
        layoutMode === "fullscreen" && "h-[calc(100dvh-3rem)] md:h-[calc(100dvh-6rem)]",
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-background/60 px-3 py-2.5 backdrop-blur-md sm:px-4 sm:py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <SparklesIcon className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">FlowForge Copilot</p>
            <p className="truncate text-xs text-muted-foreground">
              {layoutMode === "docked"
                ? "Docked to sidebar"
                : layoutMode === "fullscreen"
                  ? "Fullscreen mode"
                  : "Your workflow assistant"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <LayoutControlButton
            label="Dock to sidebar"
            active={layoutMode === "docked"}
            onClick={() => setLayoutMode("docked")}
          >
            <PanelRightIcon className="size-4" />
          </LayoutControlButton>
          <LayoutControlButton
            label={
              layoutMode === "fullscreen"
                ? "Exit fullscreen"
                : "Maximize / fullscreen"
            }
            active={layoutMode === "fullscreen"}
            onClick={() =>
              setLayoutMode(
                layoutMode === "fullscreen" ? "floating" : "fullscreen",
              )
            }
          >
            <Maximize2Icon className="size-4" />
          </LayoutControlButton>
          <LayoutControlButton
            label="Restore / float"
            active={layoutMode === "floating"}
            onClick={() => setLayoutMode("floating")}
          >
            <PictureInPicture2Icon className="size-4" />
          </LayoutControlButton>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Clear chat"
            onClick={clearMessages}
            disabled={messages.length === 0}
          >
            <Trash2Icon className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close copilot"
            onClick={() => onOpenChange(false)}
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={viewportRef}
          onScroll={handleViewportScroll}
          className={cn(
            "copilot-message-viewport h-full overflow-y-auto overflow-x-hidden",
            "px-3 py-4 sm:px-4",
            layoutMode === "floating" && "max-h-[calc(580px-11.5rem)]",
            layoutMode === "docked" && "max-h-[calc(100dvh-12rem)]",
            layoutMode === "fullscreen" &&
              "max-h-[calc(100dvh-16rem)] md:max-h-[calc(100dvh-20rem)]",
            "[scrollbar-width:thin] [scrollbar-color:hsl(var(--primary)/0.35)_transparent]",
            "[&::-webkit-scrollbar]:w-1.5",
            "[&::-webkit-scrollbar-track]:bg-transparent",
            "[&::-webkit-scrollbar-thumb]:rounded-full",
            "[&::-webkit-scrollbar-thumb]:bg-primary/30",
            "hover:[&::-webkit-scrollbar-thumb]:bg-primary/45",
          )}
        >
          <div className="space-y-4 pb-2">
            {emptyState ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-muted/20 p-4 text-sm text-muted-foreground backdrop-blur-sm">
                <p className="font-medium text-foreground">
                  👋 How can I help today?
                </p>
                <p className="mt-1">
                  Ask about triggers, AI models, starter templates, or prompt
                  syntax — I&apos;ll guide you step by step.
                </p>
              </div>
            ) : null}

            {messages.map((message) => (
              <CopilotMessageBubble
                key={message.id}
                message={message}
                onApplyTemplate={handleApplyTemplate}
                onOpenCredentials={handleOpenCredentials}
                onAddNodeToCanvas={handleAddNodeToCanvas}
                isApplyingTemplate={createFromTemplate.isPending}
                isOnCanvas={isOnCanvas}
                animateEntrance={animateMessageIds.has(message.id)}
              />
            ))}

            {askMutation.isPending ? <LoadingSkeleton /> : null}
            <div ref={bottomAnchorRef} className="h-px shrink-0" aria-hidden />
          </div>
        </div>

        {showScrollButton ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-label="Scroll to bottom"
            onClick={() => scrollToBottom("smooth")}
            className={cn(
              "absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/20",
              "bg-background/90 px-3 shadow-lg backdrop-blur-md",
              "animate-in fade-in slide-in-from-bottom-2 duration-200",
            )}
          >
            <ArrowDownIcon className="size-3.5" />
            Scroll to bottom
          </Button>
        ) : null}
      </div>

      <div className="shrink-0 space-y-3 border-t border-white/10 bg-background/60 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap gap-1.5">
          {quickActionChips.map((chip) => (
            <Badge
              key={chip.id}
              variant="secondary"
              className="cursor-pointer rounded-full px-2.5 py-1 transition-colors hover:bg-secondary/80"
              onClick={() => handleQuickAction(chip)}
            >
              {chip.label}
            </Badge>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <div className="relative min-w-0 flex-1">
            <Textarea
              ref={textareaRef}
              value={draft}
              onChange={(event) => {
                const value = event.target.value;
                draftBaseRef.current = value;
                setDraft(value);
              }}
              placeholder={
                speech.listening
                  ? "Listening..."
                  : "Ask about workflows, nodes, or templates..."
              }
              rows={2}
              maxLength={500}
              disabled={askMutation.isPending}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submitQuestion(draft);
                }
              }}
              className={cn(
                "min-h-12 resize-none bg-background/80 pr-12",
                speech.listening && "border-primary/50 ring-1 ring-primary/30",
              )}
            />
            {speech.supported ? (
              <div className="absolute right-2 bottom-2 flex items-center gap-1.5">
                {speech.listening ? (
                  <span className="mr-0.5 hidden text-[10px] font-medium text-primary sm:inline">
                    Listening...
                  </span>
                ) : null}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant={speech.listening ? "default" : "ghost"}
                      aria-label={
                        speech.listening ? "Stop listening" : "Start voice input"
                      }
                      aria-pressed={speech.listening}
                      disabled={askMutation.isPending}
                      onClick={() => {
                        if (!speech.listening) {
                          draftBaseRef.current = draft.trim();
                        }
                        speech.toggle();
                      }}
                      className={cn(
                        "relative size-8 rounded-full",
                        speech.listening &&
                          "bg-primary text-primary-foreground shadow-md",
                      )}
                    >
                      {speech.listening ? (
                        <>
                          <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                          <MicOffIcon className="relative size-3.5" />
                        </>
                      ) : (
                        <MicIcon className="size-3.5" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    {speech.listening ? "Stop listening" : "Voice input"}
                  </TooltipContent>
                </Tooltip>
              </div>
            ) : null}
          </div>
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || askMutation.isPending}
            aria-label="Send message"
          >
            {askMutation.isPending ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <ArrowUpIcon className="size-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};

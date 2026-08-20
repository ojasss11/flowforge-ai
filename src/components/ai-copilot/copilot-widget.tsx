"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { editorAtom } from "@/features/editor/store/atoms";
import { useAtomValue } from "jotai";
import {
  BotIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { CopilotDrawer } from "./copilot-drawer";
import {
  useCopilotLayoutMode,
  useCopilotPreferences,
} from "./use-copilot-storage";

const getRouteTip = (pathname: string) => {
  if (/^\/workflows\/[^/]+$/.test(pathname)) {
    return "💡 Save your canvas, then run with the manual trigger.";
  }

  if (pathname === "/workflows") {
    return "✨ Try a starter template to skip blank-canvas setup.";
  }

  if (pathname.startsWith("/credentials")) {
    return "🔐 Store provider keys here — encrypted at rest.";
  }

  if (pathname.startsWith("/executions")) {
    return "📊 Open a run to inspect node output and failures.";
  }

  return "Ask me about nodes, templates, or prompts.";
};

const isPaginatedListRoute = (pathname: string) =>
  pathname === "/workflows" ||
  pathname === "/executions" ||
  pathname === "/credentials";

export const AICopilotWidget = () => {
  const pathname = usePathname();
  const editor = useAtomValue(editorAtom);
  const [open, setOpen] = useState(false);
  const { muted, dismissed, hydrated, setMuted, setDismissed } =
    useCopilotPreferences();
  const { layoutMode } = useCopilotLayoutMode();

  const routeTip = useMemo(() => getRouteTip(pathname), [pathname]);
  const clearsPagination = isPaginatedListRoute(pathname);
  const hideFloatingToggle =
    open && (layoutMode === "docked" || layoutMode === "fullscreen");

  const getCanvasContext = useCallback(() => {
    if (!editor) {
      return undefined;
    }

    const nodes = editor.getNodes();
    const nodeTypes = [
      ...new Set(
        nodes
          .map((node) => node.type)
          .filter((type): type is string => Boolean(type)),
      ),
    ];

    return {
      nodeCount: nodes.length,
      nodeTypes,
    };
  }, [editor]);

  if (!hydrated || dismissed) {
    return null;
  }

  return (
    <>
      <CopilotDrawer
        open={open}
        onOpenChange={setOpen}
        currentRoute={pathname}
        getCanvasContext={getCanvasContext}
      />

      <div
        className={cn(
          "fixed right-6 z-50 flex flex-col items-end gap-2 transition-[bottom,opacity,transform] duration-300 ease-out",
          clearsPagination ? "bottom-24" : "bottom-6",
          hideFloatingToggle &&
            "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        {!open && !muted && routeTip ? (
          <Badge
            variant="secondary"
            className="max-w-[15rem] cursor-pointer rounded-full border border-white/20 bg-background/75 px-3 py-1 text-left text-xs shadow-lg backdrop-blur-md transition-transform hover:scale-[1.02]"
            onClick={() => setOpen(true)}
          >
            {routeTip}
          </Badge>
        ) : null}

        <div className="group relative">
          <div className="pointer-events-none absolute -top-1 -right-1 z-10">
            <span className="relative flex size-4">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary/40 opacity-75" />
              <span className="relative inline-flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                <SparklesIcon className="size-2.5" />
              </span>
            </span>
          </div>

          <div className="absolute -top-2 -left-2 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  className="size-7 rounded-full border bg-background/90 shadow-md backdrop-blur-md"
                  aria-label={
                    muted ? "Unmute copilot tips" : "Mute copilot tips"
                  }
                  onClick={() => setMuted(!muted)}
                >
                  {muted ? (
                    <VolumeXIcon className="size-3.5" />
                  ) : (
                    <Volume2Icon className="size-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">
                {muted ? "Show contextual tips" : "Mute contextual tips"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="secondary"
                  className="size-7 rounded-full border bg-background/90 shadow-md backdrop-blur-md"
                  aria-label="Dismiss copilot"
                  onClick={() => {
                    setOpen(false);
                    setDismissed(true);
                  }}
                >
                  <XIcon className="size-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left">Dismiss copilot</TooltipContent>
            </Tooltip>
          </div>

          <button
            type="button"
            aria-label="Open FlowForge Copilot"
            aria-expanded={open}
            onClick={() => setOpen((previous) => !previous)}
            className={cn(
              "relative flex size-14 items-center justify-center rounded-full border border-white/25 bg-background/55 shadow-2xl backdrop-blur-xl transition-all duration-300 ease-out",
              "hover:scale-105 hover:bg-background/70 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
              open && "scale-105 ring-2 ring-primary/40",
            )}
          >
            <Avatar className="size-12 border border-white/20 shadow-inner">
              <AvatarFallback className="bg-gradient-to-br from-primary/20 via-background to-primary/10 text-primary">
                <BotIcon className="size-6" />
              </AvatarFallback>
            </Avatar>
          </button>
        </div>
      </div>
    </>
  );
};

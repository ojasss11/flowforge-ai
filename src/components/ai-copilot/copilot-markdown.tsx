"use client";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type MarkdownBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "numbered"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "spacer" }
  | { kind: "code"; language: string; code: string };

const parseMarkdownBlocks = (content: string): MarkdownBlock[] => {
  const lines = content.split("\n");
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index] ?? "";
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim() || "text";
      const codeLines: string[] = [];
      index += 1;

      while (index < lines.length) {
        const next = lines[index] ?? "";
        if (next.trim().startsWith("```")) {
          index += 1;
          break;
        }
        codeLines.push(next);
        index += 1;
      }

      blocks.push({
        kind: "code",
        language,
        code: codeLines.join("\n"),
      });
      continue;
    }

    if (!trimmed) {
      blocks.push({ kind: "spacer" });
      index += 1;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push({ kind: "heading", level: 3, text: trimmed.slice(4) });
    } else if (trimmed.startsWith("## ")) {
      blocks.push({ kind: "heading", level: 2, text: trimmed.slice(3) });
    } else if (trimmed.startsWith("# ")) {
      blocks.push({ kind: "heading", level: 1, text: trimmed.slice(2) });
    } else if (trimmed.startsWith("- ")) {
      blocks.push({ kind: "bullet", text: trimmed.slice(2) });
    } else if (/^\d+\.\s/.test(trimmed)) {
      blocks.push({
        kind: "numbered",
        text: trimmed.replace(/^\d+\.\s/, ""),
      });
    } else {
      blocks.push({ kind: "paragraph", text: trimmed });
    }

    index += 1;
  }

  return blocks;
};

const renderInline = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={index}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <span key={index}>{part}</span>;
  });
};

const CodeBlock = ({ language, code }: { language: string; code: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }, [code]);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  return (
    <div className="group/code my-2 overflow-hidden rounded-xl border border-white/10 bg-[#0f1419] shadow-inner">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/40 px-3 py-1.5">
        <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wide text-zinc-300">
          {language}
        </span>
        <Tooltip open={copied ? true : undefined}>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className={cn(
                "h-7 gap-1.5 rounded-md px-2 text-[11px] text-zinc-300 hover:bg-white/10 hover:text-white",
                copied && "text-emerald-400 hover:text-emerald-300",
              )}
              onClick={() => void handleCopy()}
              aria-label={copied ? "Copied" : "Copy code"}
            >
              {copied ? (
                <>
                  <CheckIcon className="size-3.5 animate-in zoom-in-50 duration-200" />
                  Copied! ✓
                </>
              ) : (
                <>
                  <CopyIcon className="size-3.5 transition-transform group-hover/code:scale-105" />
                  Copy
                </>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">
            {copied ? "Copied! ✓" : "Copy to clipboard"}
          </TooltipContent>
        </Tooltip>
      </div>
      <pre className="overflow-x-auto p-3 text-[12px] leading-relaxed text-zinc-100">
        <code className="font-mono whitespace-pre">{code}</code>
      </pre>
    </div>
  );
};

export const CopilotMarkdown = ({ content }: { content: string }) => {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div className="min-w-0 space-y-1.5 break-words text-sm leading-relaxed [overflow-wrap:anywhere]">
      {blocks.map((block, index) => {
        if (block.kind === "spacer") {
          return <div key={index} className="h-1" />;
        }

        if (block.kind === "code") {
          return (
            <CodeBlock
              key={index}
              language={block.language}
              code={block.code}
            />
          );
        }

        if (block.kind === "heading") {
          if (block.level === 3) {
            return (
              <h4
                key={index}
                className="pt-1 text-xs font-semibold tracking-wide uppercase text-muted-foreground"
              >
                {renderInline(block.text)}
              </h4>
            );
          }

          if (block.level === 2) {
            return (
              <h3 key={index} className="pt-1 text-sm font-semibold">
                {renderInline(block.text)}
              </h3>
            );
          }

          return (
            <h2 key={index} className="pt-1 text-base font-semibold">
              {renderInline(block.text)}
            </h2>
          );
        }

        if (block.kind === "bullet") {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-current opacity-40" />
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {renderInline(block.text)}
              </span>
            </div>
          );
        }

        if (block.kind === "numbered") {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="shrink-0 text-muted-foreground">•</span>
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {renderInline(block.text)}
              </span>
            </div>
          );
        }

        return <p key={index}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
};

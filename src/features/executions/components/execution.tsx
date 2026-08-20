"use client";

import { ExecutionStatus } from "@/generated/prisma";
import {
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  CopyIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  XCircleIcon,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSuspenseExecution } from "@/features/executions/hooks/use-executions";
import type {
  ExecutionOutput,
  ExecutionStepLog,
  ExecutionStepStatus,
} from "@/inngest/execution-output";
import { cn } from "@/lib/utils";

type TokenUsage = {
  input: number | null;
  output: number | null;
  total: number | null;
};

const formatCount = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  return new Intl.NumberFormat().format(value);
};

const toTokenCount = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const readUsageRecord = (usage: Record<string, unknown>): TokenUsage => {
  const input =
    toTokenCount(usage.inputTokens) ??
    toTokenCount(usage.promptTokens) ??
    toTokenCount(usage.input);
  const output =
    toTokenCount(usage.outputTokens) ??
    toTokenCount(usage.completionTokens) ??
    toTokenCount(usage.output);
  const total =
    toTokenCount(usage.totalTokens) ??
    toTokenCount(usage.total) ??
    (input != null && output != null ? input + output : null);

  return { input, output, total };
};

const usageFromOutput = (output: unknown): TokenUsage | null => {
  if (!output || typeof output !== "object") {
    return null;
  }

  const values = Array.isArray(output) ? output : Object.values(output);

  for (const value of values) {
    if (!value || typeof value !== "object") {
      continue;
    }

    const usage = (value as { usage?: Record<string, unknown> }).usage;
    if (!usage) {
      continue;
    }

    return readUsageRecord(usage);
  }

  return null;
};

const getStatusIcon = (status: ExecutionStatus | ExecutionStepStatus) => {
  switch (status) {
    case ExecutionStatus.SUCCESS:
    case "SUCCESS":
      return <CheckCircle2Icon className="size-5 text-emerald-700" />;
    case ExecutionStatus.FAILED:
    case "FAILED":
      return <XCircleIcon className="size-5 text-red-700" />;
    case ExecutionStatus.RUNNING:
      return <Loader2Icon className="size-5 animate-spin text-blue-700" />;
    default:
      return <ClockIcon className="size-5 text-slate-500" />;
  }
};

const formatStatus = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase();

const statusBadgeClass = (status: ExecutionStatus | ExecutionStepStatus) => {
  switch (status) {
    case ExecutionStatus.SUCCESS:
    case "SUCCESS":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case ExecutionStatus.FAILED:
    case "FAILED":
      return "border-red-200 bg-red-50 text-red-800";
    case ExecutionStatus.RUNNING:
      return "border-blue-200 bg-blue-50 text-blue-800";
    default:
      return "border-slate-200 bg-slate-100 text-slate-700";
  }
};

const formatDuration = (ms: number) => {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
};

const parseExecutionOutput = (output: unknown): ExecutionOutput => {
  if (!output || typeof output !== "object" || Array.isArray(output)) {
    return { result: {}, steps: [] };
  }

  const record = output as Record<string, unknown>;
  if (Array.isArray(record.steps)) {
    return {
      result:
        record.result && typeof record.result === "object"
          ? (record.result as Record<string, unknown>)
          : {},
      steps: record.steps as ExecutionStepLog[],
    };
  }

  return {
    result: record,
    steps: [],
  };
};

const TokenUsageBadges = ({ usage }: { usage: TokenUsage }) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge
        variant="outline"
        className="border-sky-200 bg-sky-50 font-medium text-sky-800"
      >
        Input
        <span className="font-mono tabular-nums">{formatCount(usage.input)}</span>
      </Badge>
      <Badge
        variant="outline"
        className="border-violet-200 bg-violet-50 font-medium text-violet-800"
      >
        Output
        <span className="font-mono tabular-nums">{formatCount(usage.output)}</span>
      </Badge>
      <Badge
        variant="outline"
        className="border-slate-300 bg-slate-900 font-medium text-white"
      >
        Total Tokens
        <span className="font-mono tabular-nums">{formatCount(usage.total)}</span>
      </Badge>
    </div>
  );
};

const JsonNode = ({
  label,
  value,
  depth = 0,
}: {
  label?: string;
  value: unknown;
  depth?: number;
}) => {
  const [open, setOpen] = useState(depth < 1);
  const isObject = value !== null && typeof value === "object";

  if (!isObject) {
    return (
      <div className="font-mono text-xs leading-6">
        {label ? (
          <span className="text-muted-foreground">{label}: </span>
        ) : null}
        <span>{JSON.stringify(value)}</span>
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((item, index) => [String(index), item] as const)
    : Object.entries(value);

  return (
    <div>
      <button
        type="button"
        className="inline-flex items-center gap-1 font-mono text-xs"
        onClick={() => setOpen((current) => !current)}
      >
        {open ? (
          <MinusIcon className="size-3" />
        ) : (
          <PlusIcon className="size-3" />
        )}
        {label ? <span className="text-muted-foreground">{label}</span> : null}
        <span className="text-muted-foreground">
          {Array.isArray(value) ? `[${value.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open ? (
        <div className="ml-4 border-l pl-3">
          {entries.map(([key, nested]) => (
            <JsonNode key={key} label={key} value={nested} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

const JsonInspector = ({ value }: { value: unknown }) => {
  const raw = JSON.stringify(value ?? {}, null, 2);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Tooltip open={copied}>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copy}
              aria-label={copied ? "Copied JSON" : "Copy JSON"}
              className={cn(
                "min-w-28 transition-colors",
                copied &&
                  "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800",
              )}
            >
              {copied ? (
                <CheckIcon className="size-3.5 animate-in zoom-in-50 fade-in-0" />
              ) : (
                <CopyIcon className="size-3.5" />
              )}
              {copied ? "Copied!" : "Copy JSON"}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            <span className="inline-flex items-center gap-1.5">
              <CheckIcon className="size-3" />
              Copied!
            </span>
          </TooltipContent>
        </Tooltip>
      </div>
      <ScrollArea className="h-72 rounded-md border bg-muted/40 p-3">
        <JsonNode value={value ?? {}} />
      </ScrollArea>
    </div>
  );
};

const StepRow = ({ step }: { step: ExecutionStepLog }) => {
  const [open, setOpen] = useState(step.status === "FAILED");
  const usage = usageFromOutput(step.output);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div className="rounded-md border p-3">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-3 text-left"
          >
            {getStatusIcon(step.status)}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium tracking-tight">
                {step.nodeName}
              </p>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {step.nodeType.replaceAll("_", " ").toLowerCase()}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "text-[11px] font-semibold tracking-wide",
                statusBadgeClass(step.status),
              )}
            >
              {formatStatus(step.status)}
            </Badge>
            <Badge
              variant="outline"
              className="border-slate-200 bg-white font-mono text-[11px] tabular-nums text-slate-800"
            >
              {formatDuration(step.durationMs)}
            </Badge>
            <ChevronDownIcon className="size-4 text-muted-foreground" />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <p>Started {new Date(step.startedAt).toLocaleString()}</p>
            <p>Finished {new Date(step.completedAt).toLocaleString()}</p>
          </div>
          {usage ? <TokenUsageBadges usage={usage} /> : null}
          {step.error ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 font-mono text-xs text-red-800">
              {step.error}
            </p>
          ) : null}
          {step.output ? <JsonInspector value={step.output} /> : null}
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};

export const ExecutionView = ({
  executionId,
}: {
  executionId: string;
}) => {
  const { data: execution } = useSuspenseExecution(executionId);
  const [showStackTrace, setShowStackTrace] = useState(false);
  const parsedOutput = useMemo(
    () => parseExecutionOutput(execution.output),
    [execution.output],
  );
  const runUsage = useMemo(
    () =>
      usageFromOutput(parsedOutput.result) ??
      parsedOutput.steps.reduce<TokenUsage | null>((found, step) => {
        return found ?? usageFromOutput(step.output);
      }, null),
    [parsedOutput],
  );

  const durationMs = execution.completedAt
    ? new Date(execution.completedAt).getTime() -
      new Date(execution.startedAt).getTime()
    : null;

  return (
    <Card className="shadow-none">
      <CardHeader>
        <div className="flex items-center gap-3">
          {getStatusIcon(execution.status)}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>{formatStatus(execution.status)}</CardTitle>
              <Badge
                variant="outline"
                className={cn(
                  "text-[11px] font-semibold tracking-wide",
                  statusBadgeClass(execution.status),
                )}
              >
                {formatStatus(execution.status)}
              </Badge>
              {durationMs != null ? (
                <Badge
                  variant="outline"
                  className="border-slate-200 bg-white font-mono text-[11px] tabular-nums text-slate-800"
                >
                  {formatDuration(durationMs)}
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              Execution for {execution.workflow.name}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {runUsage ? <TokenUsageBadges usage={runUsage} /> : null}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Workflow</p>
            <Link
              prefetch
              className="text-sm text-primary hover:underline"
              href={`/workflows/${execution.workflowId}`}
            >
              {execution.workflow.name}
            </Link>
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground">Status</p>
            <Badge
              variant="outline"
              className={cn(
                "mt-0.5 text-[11px] font-semibold tracking-wide",
                statusBadgeClass(execution.status),
              )}
            >
              {formatStatus(execution.status)}
            </Badge>
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground">Started</p>
            <p className="text-sm">
              {formatDistanceToNow(execution.startedAt, { addSuffix: true })}
            </p>
          </div>

          {execution.completedAt ? (
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Completed
              </p>
              <p className="text-sm">
                {formatDistanceToNow(execution.completedAt, {
                  addSuffix: true,
                })}
              </p>
            </div>
          ) : null}

          {durationMs != null ? (
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Duration
              </p>
              <p className="font-mono text-sm tabular-nums text-foreground">
                {formatDuration(durationMs)}
              </p>
            </div>
          ) : null}

          <div>
            <p className="text-sm font-medium text-muted-foreground">Event ID</p>
            <p className="break-all font-mono text-xs text-foreground">
              {execution.inngestEventId}
            </p>
          </div>
        </div>

        {execution.error ? (
          <div className="space-y-3 rounded-md bg-red-50 p-4">
            <div>
              <p className="mb-2 text-sm font-medium text-red-900">Error</p>
              <p className="font-mono text-sm text-red-800">{execution.error}</p>
            </div>

            {execution.errorStack ? (
              <Collapsible
                open={showStackTrace}
                onOpenChange={setShowStackTrace}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-900 hover:bg-red-100"
                  >
                    {showStackTrace ? "Hide stack trace" : "Show stack trace"}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <pre className="mt-2 overflow-auto bg-red-100 p-2 font-mono text-xs text-red-800">
                    {execution.errorStack}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            ) : null}
          </div>
        ) : null}

        <Tabs defaultValue={parsedOutput.steps.length ? "steps" : "json"}>
          <TabsList>
            <TabsTrigger value="steps">
              Steps ({parsedOutput.steps.length})
            </TabsTrigger>
            <TabsTrigger value="json">JSON output</TabsTrigger>
          </TabsList>
          <TabsContent value="steps" className="space-y-2 pt-3">
            {parsedOutput.steps.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No step timings were recorded for this run.
              </p>
            ) : (
              parsedOutput.steps.map((step) => (
                <StepRow key={`${step.nodeId}-${step.startedAt}`} step={step} />
              ))
            )}
          </TabsContent>
          <TabsContent value="json" className="pt-3">
            <JsonInspector value={parsedOutput} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

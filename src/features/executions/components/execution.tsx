"use client";

import { ExecutionStatus } from "@/generated/prisma";
import {
  CheckCircle2Icon,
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
import { useMemo, useState } from "react";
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
import { useSuspenseExecution } from "@/features/executions/hooks/use-executions";
import type { ExecutionOutput, ExecutionStepLog } from "@/inngest/execution-output";
import { toast } from "sonner";

const getStatusIcon = (status: ExecutionStatus) => {
  switch (status) {
    case ExecutionStatus.SUCCESS:
      return <CheckCircle2Icon className="size-5 text-green-600" />;
    case ExecutionStatus.FAILED:
      return <XCircleIcon className="size-5 text-red-600" />;
    case ExecutionStatus.RUNNING:
      return <Loader2Icon className="size-5 animate-spin text-blue-600" />;
    default:
      return <ClockIcon className="size-5 text-muted-foreground" />;
  }
};

const formatStatus = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase();

const usageFromOutput = (output: unknown) => {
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

    return {
      input: usage.inputTokens ?? usage.promptTokens,
      output: usage.outputTokens ?? usage.completionTokens,
      total: usage.totalTokens,
    };
  }

  return null;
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

  const copy = async () => {
    await navigator.clipboard.writeText(raw);
    toast.success("JSON copied");
  };

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          <CopyIcon className="size-3.5" />
          Copy JSON
        </Button>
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
          <button type="button" className="flex w-full items-center gap-3 text-left">
            {step.status === "SUCCESS" ? (
              <CheckCircle2Icon className="size-4 text-green-600" />
            ) : step.status === "FAILED" ? (
              <XCircleIcon className="size-4 text-red-600" />
            ) : (
              <ClockIcon className="size-4 text-muted-foreground" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{step.nodeName}</p>
              <p className="text-xs text-muted-foreground">{step.nodeType}</p>
            </div>
            {usage?.total != null ? (
              <Badge variant="secondary">{String(usage.total)} tokens</Badge>
            ) : null}
            <Badge variant="outline">{formatDuration(step.durationMs)}</Badge>
            <ChevronDownIcon className="size-4 text-muted-foreground" />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <p>Started {new Date(step.startedAt).toLocaleString()}</p>
            <p>Finished {new Date(step.completedAt).toLocaleString()}</p>
          </div>
          {usage ? (
            <p className="text-xs text-muted-foreground">
              Tokens: {String(usage.input ?? "—")} in / {String(usage.output ?? "—")} out
              {usage.total != null ? ` (${String(usage.total)} total)` : ""}
            </p>
          ) : null}
          {step.error ? (
            <p className="font-mono text-xs text-red-700">{step.error}</p>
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

  const duration = execution.completedAt
    ? Math.round(
        (new Date(execution.completedAt).getTime() -
          new Date(execution.startedAt).getTime()) /
          1000,
      )
    : null;

  return (
    <Card className="shadow-none">
      <CardHeader>
        <div className="flex items-center gap-3">
          {getStatusIcon(execution.status)}
          <div>
            <CardTitle>{formatStatus(execution.status)}</CardTitle>
            <CardDescription>
              Execution for {execution.workflow.name}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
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
            <p className="text-sm">{formatStatus(execution.status)}</p>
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

          {duration !== null ? (
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Duration
              </p>
              <p className="text-sm">{duration}s</p>
            </div>
          ) : null}

          <div>
            <p className="text-sm font-medium text-muted-foreground">Event ID</p>
            <p className="break-all text-sm">{execution.inngestEventId}</p>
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

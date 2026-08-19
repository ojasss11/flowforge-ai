"use client";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  ArrowLeftIcon,
  Loader2Icon,
  PlayIcon,
  SaveIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  useExecuteWorkflow,
  useSuspenseWorkflow,
  useUpdateWorkflow,
  useUpdateWorkflowName,
} from "@/features/workflows/hooks/use-workflows";
import { useAtom, useAtomValue } from "jotai";
import {
  editorAtom,
  editorHasManualTriggerAtom,
  editorIsDirtyAtom,
} from "../store/atoms";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  nodeComponents,
  type RegisteredNodeType,
} from "@/config/node-components";

const NAME_SAVE_DEBOUNCE_MS = 500;

export const EditorSaveButton = ({ workflowId }: { workflowId: string }) => {
  const editor = useAtomValue(editorAtom);
  const [isDirty, setDirty] = useAtom(editorIsDirtyAtom);
  const saveWorkflow = useUpdateWorkflow();

  const handleSave = () => {
    if (!editor) {
      return;
    }

    const nodes = editor.getNodes().flatMap((node) => {
      if (!node.type || !(node.type in nodeComponents)) {
        return [];
      }

      return [
        {
          id: node.id,
          type: node.type as RegisteredNodeType,
          position: node.position,
          data: (node.data ?? {}) as Record<string, unknown>,
        },
      ];
    });

    const nodeIds = new Set(nodes.map((node) => node.id));
    const edges = editor
      .getEdges()
      .filter((edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target))
      .map((edge) => ({
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle,
        targetHandle: edge.targetHandle,
      }));

    saveWorkflow.mutate(
      {
        id: workflowId,
        nodes,
        edges,
      },
      {
        onSuccess: () => {
          setDirty(false);
        },
      },
    );
  };

  return (
    <Button
      size="sm"
      variant={isDirty ? "default" : "outline"}
      onClick={handleSave}
      disabled={saveWorkflow.isPending || !editor}
    >
      {saveWorkflow.isPending ? (
        <Loader2Icon className="size-4 animate-spin" />
      ) : (
        <SaveIcon className="size-4" />
      )}
      Save
      {isDirty ? (
        <span className="size-1.5 rounded-full bg-primary-foreground" />
      ) : null}
    </Button>
  );
};

export const EditorExecuteButton = ({ workflowId }: { workflowId: string }) => {
  const hasManualTrigger = useAtomValue(editorHasManualTriggerAtom);
  const executeWorkflow = useExecuteWorkflow();

  const handleExecute = () => {
    executeWorkflow.mutate({ id: workflowId });
  };

  const button = (
    <Button
      size="sm"
      onClick={handleExecute}
      disabled={executeWorkflow.isPending || !hasManualTrigger}
    >
      {executeWorkflow.isPending ? (
        <Loader2Icon className="size-4 animate-spin" />
      ) : (
        <PlayIcon className="size-4" />
      )}
      Execute
    </Button>
  );

  if (hasManualTrigger) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">{button}</span>
      </TooltipTrigger>
      <TooltipContent>Add a manual trigger to run from the editor</TooltipContent>
    </Tooltip>
  );
};

export const EditorNameInput = ({ workflowId }: { workflowId: string }) => {
  const { data: workflow } = useSuspenseWorkflow(workflowId);
  const updateWorkflow = useUpdateWorkflowName();

  const [name, setName] = useState(workflow.name);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nameRef = useRef(name);

  nameRef.current = name;

  const persistName = useCallback(
    (nextName: string) => {
      const trimmed = nextName.trim();

      if (!trimmed || trimmed === workflow.name) {
        if (!trimmed) {
          setName(workflow.name);
        }
        return;
      }

      updateWorkflow.mutate({
        id: workflowId,
        name: trimmed,
      });
    },
    [updateWorkflow, workflow.name, workflowId],
  );

  useEffect(() => {
    setName(workflow.name);
  }, [workflow.name]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleChange = (value: string) => {
    setName(value);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      persistName(value);
    }, NAME_SAVE_DEBOUNCE_MS);
  };

  const handleBlur = () => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    persistName(nameRef.current);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }

    if (event.key === "Escape") {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      setName(workflow.name);
      event.currentTarget.blur();
    }
  };

  return (
    <div className="flex min-w-0 items-center gap-2">
      <Input
        value={name}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        aria-label="Workflow name"
        disabled={updateWorkflow.isPending}
        className="h-8 max-w-[min(100%,16rem)] border-transparent bg-transparent px-2 font-medium shadow-none hover:border-input focus-visible:border-ring"
      />
      {updateWorkflow.isPending ? (
        <Loader2Icon className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
      ) : null}
    </div>
  );
};

export const EditorHeader = ({ workflowId }: { workflowId: string }) => {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger />
      <Button variant="ghost" size="icon" className="size-8 shrink-0" asChild>
        <Link href="/workflows" prefetch aria-label="Back to workflows">
          <ArrowLeftIcon className="size-4" />
        </Link>
      </Button>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <EditorNameInput workflowId={workflowId} />
        <ButtonGroup className="shrink-0">
          <EditorSaveButton workflowId={workflowId} />
          <EditorExecuteButton workflowId={workflowId} />
        </ButtonGroup>
      </div>
    </header>
  );
};

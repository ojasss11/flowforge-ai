"use client";

import { Button } from "@/components/ui/button";
import { createId } from "@paralleldrive/cuid2";
import { useReactFlow } from "@xyflow/react";
import { useSetAtom } from "jotai";
import { SparklesIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { editorIsDirtyAtom } from "@/features/editor/store/atoms";
import { TemplateGalleryDialog } from "@/features/workflows/components/workflow-templates";
import type { WorkflowTemplate } from "@/features/workflows/lib/templates";

/**
 * Shown on a blank canvas so a new workflow can be filled in without hunting
 * through the node selector. Nodes are applied locally and flagged dirty, so
 * nothing is persisted until the user saves.
 */
export const CanvasTemplateStarter = () => {
  const [open, setOpen] = useState(false);
  const { setNodes, setEdges, fitView } = useReactFlow();
  const setDirty = useSetAtom(editorIsDirtyAtom);

  const handleSelect = useCallback(
    (template: WorkflowTemplate) => {
      const nodeIds = new Map(
        template.nodes.map((node) => [node.key, createId()] as const),
      );

      setNodes(
        template.nodes.map((node) => ({
          id: nodeIds.get(node.key)!,
          type: node.type,
          position: node.position,
          data: node.data,
        })),
      );

      setEdges(
        template.edges.map((edge) => ({
          id: createId(),
          source: nodeIds.get(edge.from)!,
          target: nodeIds.get(edge.to)!,
          sourceHandle: "main",
          targetHandle: "main",
        })),
      );

      setDirty(true);
      setOpen(false);

      requestAnimationFrame(() => {
        void fitView({ padding: 0.2, duration: 300 });
      });
    },
    [fitView, setDirty, setEdges, setNodes],
  );

  return (
    <>
      <TemplateGalleryDialog
        open={open}
        onOpenChange={setOpen}
        onSelect={handleSelect}
        title="Use an example template"
        description="Drop a ready-made flow onto this canvas. Review the nodes, add the credentials it needs, then save."
        actionLabel="Add to canvas"
      />
      <div className="flex items-center gap-3 rounded-lg border bg-background/95 px-3 py-2 shadow-sm backdrop-blur">
        <p className="text-sm text-muted-foreground">
          Empty canvas — start from a template?
        </p>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <SparklesIcon className="size-4" />
          Use example template
        </Button>
      </div>
    </>
  );
};

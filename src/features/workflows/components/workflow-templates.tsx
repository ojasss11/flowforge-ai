"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Loader2Icon, SparklesIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  workflowTemplates,
  type WorkflowTemplate,
  type WorkflowTemplateId,
} from "../lib/templates";
import { useCreateWorkflowFromTemplate } from "../hooks/use-workflows";

const nodeSummary = (template: WorkflowTemplate) =>
  template.nodes
    .map((node) =>
      node.type
        .split("_")
        .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
        .join(" "),
    )
    .join(" → ");

interface TemplateGalleryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: WorkflowTemplate) => void;
  title?: string;
  description?: string;
  actionLabel?: string;
  pendingTemplateId?: WorkflowTemplateId | null;
}

export const TemplateGalleryDialog = ({
  open,
  onOpenChange,
  onSelect,
  title = "Start from a template",
  description = "Pre-wired workflows you can run in a couple of clicks. Fill in the credentials each one needs and hit Execute.",
  actionLabel = "Use template",
  pendingTemplateId = null,
}: TemplateGalleryDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {workflowTemplates.map((template) => {
            const isPending = pendingTemplateId === template.id;

            return (
              <div
                key={template.id}
                className={cn(
                  "flex flex-col gap-3 rounded-lg border p-4 transition-shadow hover:shadow-sm",
                  isPending && "opacity-70",
                )}
              >
                <div className="flex flex-col gap-1">
                  <h3 className="font-medium">{template.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {template.description}
                  </p>
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  {nodeSummary(template)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {template.requirements.map((requirement) => (
                    <Badge key={requirement} variant="secondary">
                      {requirement}
                    </Badge>
                  ))}
                </div>
                <Button
                  type="button"
                  className="mt-auto w-full"
                  size="sm"
                  disabled={Boolean(pendingTemplateId)}
                  onClick={() => onSelect(template)}
                >
                  {isPending ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <SparklesIcon className="size-4" />
                  )}
                  {actionLabel}
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

/**
 * Dashboard entry point: creates a fully wired workflow and opens the editor.
 */
export const UseTemplateButton = ({
  variant = "outline",
  className,
}: {
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] =
    useState<WorkflowTemplateId | null>(null);
  const router = useRouter();
  const createFromTemplate = useCreateWorkflowFromTemplate();

  const handleSelect = useCallback(
    (template: WorkflowTemplate) => {
      setPendingTemplateId(template.id);

      createFromTemplate.mutate(
        { templateId: template.id },
        {
          onSuccess: (workflow) => {
            setOpen(false);
            router.push(`/workflows/${workflow.id}`);
          },
          onSettled: () => {
            setPendingTemplateId(null);
          },
        },
      );
    },
    [createFromTemplate, router],
  );

  return (
    <>
      <TemplateGalleryDialog
        open={open}
        onOpenChange={setOpen}
        onSelect={handleSelect}
        pendingTemplateId={pendingTemplateId}
      />
      <Button
        type="button"
        size="sm"
        variant={variant}
        className={className}
        onClick={() => setOpen(true)}
      >
        <SparklesIcon className="size-4" />
        Use example template
      </Button>
    </>
  );
};

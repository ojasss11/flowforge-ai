"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTRPC } from "@/trpc/client";
import { useQuery } from "@tanstack/react-query";
import { CopyIcon, Loader2Icon } from "lucide-react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { generateGoogleFormScript } from "./utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const copyText = async (value: string, success: string) => {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(success);
  } catch {
    toast.error("Failed to copy");
  }
};

export const GoogleFormTriggerDialog = ({ open, onOpenChange }: Props) => {
  const params = useParams();
  const workflowId = params.workflowId as string;
  const trpc = useTRPC();
  const webhookQuery = useQuery({
    ...trpc.workflows.getWebhookConfig.queryOptions({
      id: workflowId,
      kind: "google-form",
    }),
    enabled: open && Boolean(workflowId),
  });

  const webhookUrl = webhookQuery.data?.url ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Google Form Trigger</DialogTitle>
          <DialogDescription>
            This URL includes a unique token. Anyone with it can trigger this
            workflow, so keep it private.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="webhook-url">Secure webhook URL</Label>
            <div className="flex gap-2">
              <Input
                id="webhook-url"
                value={webhookUrl}
                readOnly
                placeholder={webhookQuery.isLoading ? "Generating URL..." : ""}
                className="font-mono text-sm"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={!webhookUrl}
                onClick={() => copyText(webhookUrl, "Webhook URL copied")}
              >
                {webhookQuery.isLoading ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <CopyIcon className="size-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Auth uses query param <code>token</code> or header{" "}
              <code>{webhookQuery.data?.headerName ?? "x-webhook-token"}</code>.
            </p>
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Setup</h4>
            <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
              <li>Open your Google Form</li>
              <li>Three-dot menu → Script editor</li>
              <li>Paste the Apps Script below (URL is already filled in)</li>
              <li>Save, then Triggers → Add Trigger</li>
              <li>Event: From form → On form submit</li>
            </ol>
          </div>

          <div className="space-y-3 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Google Apps Script</h4>
            <Button
              type="button"
              variant="outline"
              disabled={!webhookUrl}
              onClick={() =>
                copyText(
                  generateGoogleFormScript(webhookUrl),
                  "Script copied to clipboard",
                )
              }
            >
              <CopyIcon className="mr-2 size-4" />
              Copy Apps Script
            </Button>
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Available variables</h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>
                <code className="rounded bg-background px-1 py-0.5">
                  {"{{googleForm.respondentEmail}}"}
                </code>
              </li>
              <li>
                <code className="rounded bg-background px-1 py-0.5">
                  {"{{googleForm.responses['Question Name']}}"}
                </code>
              </li>
              <li>
                <code className="rounded bg-background px-1 py-0.5">
                  {"{{json googleForm.responses}}"}
                </code>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

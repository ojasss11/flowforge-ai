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

export const StripeTriggerDialog = ({ open, onOpenChange }: Props) => {
  const params = useParams();
  const workflowId = params.workflowId as string;
  const trpc = useTRPC();
  const webhookQuery = useQuery({
    ...trpc.workflows.getWebhookConfig.queryOptions({
      id: workflowId,
      kind: "stripe",
    }),
    enabled: open && Boolean(workflowId),
  });

  const webhookUrl = webhookQuery.data?.url ?? "";
  const stripeCliSnippet = webhookUrl
    ? `stripe listen --forward-to "${webhookUrl}"`
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Stripe Trigger</DialogTitle>
          <DialogDescription>
            The URL includes a unique token bound to this workflow. If
            STRIPE_WEBHOOK_SECRET is set, Stripe-Signature is also verified.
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
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Stripe Dashboard</h4>
            <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
              <li>Developers → Webhooks → Add endpoint</li>
              <li>Paste the secure URL above (keep the token query param)</li>
              <li>Select events such as payment_intent.succeeded</li>
              <li>
                Copy the signing secret into{" "}
                <code>STRIPE_WEBHOOK_SECRET</code> for signature verification
              </li>
            </ol>
          </div>

          <div className="space-y-3 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Stripe CLI snippet</h4>
            <div className="flex gap-2">
              <Input
                readOnly
                value={stripeCliSnippet}
                className="font-mono text-xs"
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                disabled={!stripeCliSnippet}
                onClick={() =>
                  copyText(stripeCliSnippet, "CLI command copied")
                }
              >
                <CopyIcon className="size-4" />
              </Button>
            </div>
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <h4 className="text-sm font-medium">Available variables</h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>
                <code className="rounded bg-background px-1 py-0.5">
                  {"{{stripe.eventType}}"}
                </code>
              </li>
              <li>
                <code className="rounded bg-background px-1 py-0.5">
                  {"{{json stripe}}"}
                </code>
              </li>
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

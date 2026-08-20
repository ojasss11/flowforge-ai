import { serve } from "inngest/next";
import { inngest, isInngestDev } from "@/inngest/client";
import { executeWorkflow } from "@/inngest/functions";

if (isInngestDev) {
  inngest.setEnvVars({
    INNGEST_DEV: process.env.INNGEST_DEV || "1",
  });
}

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [executeWorkflow],
});

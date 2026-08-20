import { Inngest } from "inngest";

export const isInngestDev =
  process.env.NODE_ENV === "development" || process.env.INNGEST_DEV === "1";

export const inngest = new Inngest({
  id: "nodebase",
  isDev: isInngestDev,
});

if (isInngestDev) {
  inngest.setEnvVars({
    INNGEST_DEV: process.env.INNGEST_DEV || "1",
  });
}

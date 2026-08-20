import { createUserScopedChannel } from "./shared";

export const MANUAL_TRIGGER_CHANNEL_NAME = "manual-trigger-execution";

export const manualTriggerChannel = createUserScopedChannel(
  MANUAL_TRIGGER_CHANNEL_NAME,
);

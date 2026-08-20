import { createUserScopedChannel } from "./shared";

export const STRIPE_TRIGGER_CHANNEL_NAME = "stripe-trigger-execution";

export const stripeTriggerChannel = createUserScopedChannel(
  STRIPE_TRIGGER_CHANNEL_NAME,
);

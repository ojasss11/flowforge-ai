import { createUserScopedChannel } from "./shared";

export const GOOGLE_FORM_TRIGGER_CHANNEL_NAME = "google-form-trigger-execution";

export const googleFormTriggerChannel = createUserScopedChannel(
  GOOGLE_FORM_TRIGGER_CHANNEL_NAME,
);

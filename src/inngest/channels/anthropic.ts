import { createUserScopedChannel } from "./shared";

export const ANTHROPIC_CHANNEL_NAME = "anthropic-execution";

export const anthropicChannel = createUserScopedChannel(ANTHROPIC_CHANNEL_NAME);

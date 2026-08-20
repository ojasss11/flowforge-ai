import { createUserScopedChannel } from "./shared";

export const OPENAI_CHANNEL_NAME = "openai-execution";

export const openAiChannel = createUserScopedChannel(OPENAI_CHANNEL_NAME);

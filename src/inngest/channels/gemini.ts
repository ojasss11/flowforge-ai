import { createUserScopedChannel } from "./shared";

export const GEMINI_CHANNEL_NAME = "gemini-execution";

export const geminiChannel = createUserScopedChannel(GEMINI_CHANNEL_NAME);

import { createUserScopedChannel } from "./shared";

export const DISCORD_CHANNEL_NAME = "discord-execution";

export const discordChannel = createUserScopedChannel(DISCORD_CHANNEL_NAME);

import { createUserScopedChannel } from "./shared";

export const SLACK_CHANNEL_NAME = "slack-execution";

export const slackChannel = createUserScopedChannel(SLACK_CHANNEL_NAME);

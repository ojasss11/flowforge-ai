import { createUserScopedChannel } from "./shared";

export const HTTP_REQUEST_CHANNEL_NAME = "http-request-execution";

export const httpRequestChannel = createUserScopedChannel(
  HTTP_REQUEST_CHANNEL_NAME,
);

import { NonRetriableError } from "inngest";
import ky, { type Options as KyOptions } from "ky";
import type { NodeExecutor } from "@/features/executions/types";
import { httpRequestChannel } from "@/inngest/channels/http-request";
import { interpolateTemplate } from "@/inngest/template";
import { configError, wrapRuntimeError } from "@/inngest/errors";

type HttpRequestData = {
  variableName?: string;
  endpoint?: string;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: { key: string; value: string }[];
  body?: string;
};

export const httpRequestExecutor: NodeExecutor<HttpRequestData> = async ({
  data,
  nodeId,
  userId,
  context,
  step,
  publish,
}) => {
  const nodeLabel = "HTTP Request node";

  await publish(
    httpRequestChannel(userId).status({
      nodeId,
      status: "loading",
    }),
  );

  try {
    if (!data.endpoint) {
      configError(nodeLabel, "No endpoint configured");
    }

    if (!data.variableName) {
      configError(nodeLabel, "Variable name not configured");
    }

    if (!data.method) {
      configError(nodeLabel, "Method not configured");
    }

    const result = await step.run(`http-request:${nodeId}`, async () => {
      const endpoint = interpolateTemplate(data.endpoint, context);
      if (!endpoint) {
        throw new NonRetriableError(`${nodeLabel}: Endpoint resolved to empty`);
      }

      const method = data.method!;
      const options: KyOptions = { method };
      const headers: Record<string, string> = {};

      for (const header of data.headers ?? []) {
        if (!header.key.trim()) {
          continue;
        }
        headers[header.key] = interpolateTemplate(header.value, context);
      }

      if (["POST", "PUT", "PATCH"].includes(method)) {
        const resolved = interpolateTemplate(data.body, context, "{}");
        try {
          JSON.parse(resolved);
        } catch {
          throw new NonRetriableError(`${nodeLabel}: Request body is not valid JSON`);
        }
        options.body = resolved;
        if (!headers["Content-Type"] && !headers["content-type"]) {
          headers["Content-Type"] = "application/json";
        }
      }

      if (Object.keys(headers).length > 0) {
        options.headers = headers;
      }

      const response = await ky(endpoint, options);
      const contentType = response.headers.get("content-type");
      const responseData = contentType?.includes("application/json")
        ? await response.json()
        : await response.text();

      return {
        ...context,
        [data.variableName!]: {
          httpResponse: {
            status: response.status,
            statusText: response.statusText,
            data: responseData ?? null,
          },
        },
      };
    });

    await publish(
      httpRequestChannel(userId).status({
        nodeId,
        status: "success",
      }),
    );

    return result;
  } catch (error) {
    await publish(
      httpRequestChannel(userId).status({
        nodeId,
        status: "error",
      }),
    );
    return wrapRuntimeError(nodeLabel, error);
  }
};

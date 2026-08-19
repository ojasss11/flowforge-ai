import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { createTRPCContext } from '@/trpc/init';
import { appRouter } from '@/trpc/routers/_app';
import { redactSecrets } from '@/lib/redact';

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: createTRPCContext,
    onError: ({ error, path }) => {
      if (error.code !== 'INTERNAL_SERVER_ERROR') {
        return;
      }

      console.error(
        `tRPC error on ${path ?? '<no-path>'}:`,
        redactSecrets(error.message),
      );
    },
  });
export { handler as GET, handler as POST };

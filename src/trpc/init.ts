import { auth } from "@/lib/auth";
import { ensureDbConnection } from "@/lib/db";
import { initTRPC, TRPCError } from "@trpc/server";
import { headers } from "next/headers";
import { redactSecrets } from "@/lib/redact";
import { cache } from "react";
import superjson from "superjson";

export const createTRPCContext = cache(async () => {
  await ensureDbConnection();

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return { auth: session };
});

type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const isProduction = process.env.NODE_ENV === "production";

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // Unexpected server errors (Prisma, provider SDKs) can carry internal
    // details, so clients only ever see a generic message in production.
    if (isProduction && error.code === "INTERNAL_SERVER_ERROR") {
      return {
        ...shape,
        message: "Internal server error",
        data: {
          ...shape.data,
          stack: undefined,
        },
      };
    }

    return {
      ...shape,
      message: redactSecrets(shape.message) ?? shape.message,
      data: {
        ...shape.data,
        stack: isProduction ? undefined : shape.data.stack,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;
export const baseProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.auth?.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Unauthorized",
    });
  }

  return next({
    ctx: {
      ...ctx,
      auth: ctx.auth,
    },
  });
});

export const premiumProcedure = protectedProcedure;

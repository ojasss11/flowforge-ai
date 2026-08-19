import prisma from "@/lib/db";
import {
  createTRPCRouter,
  premiumProcedure,
  protectedProcedure,
} from "@/trpc/init";
import { TRPCError } from "@trpc/server";
import z from "zod";
import { CredentialType } from "@/generated/prisma";
import { encrypt } from "@/lib/encryption";
import { validateApiKey } from "@/lib/secrets";
import {
  displayNameSchema,
  entityIdSchema,
  paginationSchema,
  searchSchema,
} from "@/lib/validation";
import { toPublicCredential } from "./to-public-credential";

const apiKeySchema = z
  .string()
  .trim()
  .min(8, "API key must be at least 8 characters")
  .max(512, "API key is too long");

export const credentialsRouter = createTRPCRouter({
  create: premiumProcedure
    .input(
      z.object({
        name: displayNameSchema,
        type: z.enum(CredentialType),
        value: apiKeySchema,
      }),
    )
    .mutation(({ ctx, input }) => {
      const validationError = validateApiKey(input.type, input.value);
      if (validationError) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: validationError,
        });
      }

      return prisma.credential
        .create({
          data: {
            name: input.name,
            userId: ctx.auth.user.id,
            type: input.type,
            value: encrypt(input.value),
          },
        })
        .then(toPublicCredential);
    }),
  remove: protectedProcedure
    .input(z.object({ id: entityIdSchema }))
    .mutation(async ({ ctx, input }) => {
      const credential = await prisma.credential.findFirst({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
      });

      if (!credential) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Credential not found",
        });
      }

      await prisma.credential.delete({
        where: { id: credential.id },
      });

      return {
        id: credential.id,
        name: credential.name,
      };
    }),
  update: protectedProcedure
    .input(
      z.object({
        id: entityIdSchema,
        name: displayNameSchema,
        type: z.enum(CredentialType),
        // Empty means "keep the stored key" — the raw value is never sent back
        // to the client, so an edit can legitimately omit it.
        value: apiKeySchema.optional().or(z.literal("")),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.credential.findFirst({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
      });

      if (!existing) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Credential not found",
        });
      }

      if (input.value) {
        const validationError = validateApiKey(input.type, input.value);
        if (validationError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: validationError,
          });
        }
      }

      const credential = await prisma.credential.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          type: input.type,
          ...(input.value ? { value: encrypt(input.value) } : {}),
        },
      });

      return toPublicCredential(credential);
    }),
  getOne: protectedProcedure
    .input(z.object({ id: entityIdSchema }))
    .query(async ({ ctx, input }) => {
      const credential = await prisma.credential.findFirst({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
      });

      if (!credential) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Credential not found",
        });
      }

      return toPublicCredential(credential);
    }),
  getMany: protectedProcedure
    .input(
      z.object({
        ...paginationSchema,
        search: searchSchema,
      }),
    )
    .query(async ({ ctx, input }) => {
      const { page, pageSize, search } = input;

      const [items, totalCount] = await Promise.all([
        prisma.credential.findMany({
          skip: (page - 1) * pageSize,
          take: pageSize,
          where: {
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
          orderBy: {
            updatedAt: "desc",
          },
        }),
        prisma.credential.count({
          where: {
            userId: ctx.auth.user.id,
            name: {
              contains: search,
              mode: "insensitive",
            },
          },
        }),
      ]);

      const totalPages = Math.ceil(totalCount / pageSize);

      return {
        items: items.map(toPublicCredential),
        page,
        pageSize,
        totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      };
    }),
  getByType: protectedProcedure
    .input(
      z.object({
        type: z.enum(CredentialType),
      }),
    )
    .query(async ({ input, ctx }) => {
      const credentials = await prisma.credential.findMany({
        where: { type: input.type, userId: ctx.auth.user.id },
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          id: true,
          name: true,
          type: true,
        },
      });

      return credentials;
    }),
});

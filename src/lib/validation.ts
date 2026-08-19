import z from "zod";
import { PAGINATION } from "@/config/constants";

/**
 * Database ids are cuids, but we only guarantee a bounded non-empty string so
 * malformed ids are rejected before they reach Prisma.
 */
export const entityIdSchema = z.string().trim().min(1).max(64);

export const displayNameSchema = z.string().trim().min(1).max(100);

export const searchSchema = z.string().trim().max(100).default("");

export const paginationSchema = {
  page: z.number().int().min(1).default(PAGINATION.DEFAULT_PAGE),
  pageSize: z
    .number()
    .int()
    .min(PAGINATION.MIN_PAGE_SIZE)
    .max(PAGINATION.MAX_PAGE_SIZE)
    .default(PAGINATION.DEFAULT_PAGE_SIZE),
};

/** Guards against oversized JSON blobs being persisted into Node.data. */
export const boundedJsonRecord = (maxBytes: number) =>
  z
    .record(z.string().max(200), z.unknown())
    .refine(
      (value) => {
        try {
          return JSON.stringify(value).length <= maxBytes;
        } catch {
          return false;
        }
      },
      { message: "Payload is too large" },
    );

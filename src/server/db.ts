import "server-only";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createPgPool } from "./pg-pool";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const rawUrl = process.env.DATABASE_URL ?? "";
const isPostgres = rawUrl.startsWith("postgres://") || rawUrl.startsWith("postgresql://");

function createAdapter() {
  if (!isPostgres) {
    // Memungkinkan `next build` selesai saat DATABASE_URL belum disetel; koneksi ke DB tetap gagal saat query.
    return new PrismaPg(createPgPool("postgresql://localhost:5432/pinjes?sslmode=disable"));
  }
  return new PrismaPg(createPgPool(rawUrl));
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: createAdapter(),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** Either the root client or an interactive-transaction client. */
export type Tx = Prisma.TransactionClient;

/** Interactive transaction with sane limits for Postgres. */
export const TX_OPTIONS = { maxWait: 10_000, timeout: 15_000 } as const;

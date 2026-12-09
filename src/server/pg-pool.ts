import { Pool } from "pg";

/**
 * Buat pg.Pool dari connection string PostgreSQL.
 * Untuk host remote/pooler (Supabase Supavisor, Neon, dll), hapus param sslmode agar tidak
 * ditimpa oleh pg-connection-string dan gunakan TLS dengan rejectUnauthorized: false kecuali
 * pengguna meminta sslmode=disable atau sslmode=verify-full secara eksplisit.
 */
export function createPgPool(connectionString: string): Pool {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode");
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const max = process.env.NODE_ENV === "production" ? 5 : 10;

  if (!isLocal && sslMode !== "disable" && sslMode !== "verify-full") {
    url.searchParams.delete("sslmode");
    return new Pool({
      connectionString: url.toString(),
      max,
      ssl: { rejectUnauthorized: false },
    });
  }

  return new Pool({ connectionString, max });
}

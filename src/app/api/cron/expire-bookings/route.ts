import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { logger } from "@/server/logger";
import { cleanupExpiredSessions, expireOverdueBookings } from "@/server/services/bookings";

/**
 * Dipanggil penjadwal (cron host, Vercel Cron, dsb) tiap beberapa menit:
 *   Authorization: Bearer $CRON_SECRET
 * Tanpa CRON_SECRET di env, route ini menolak semua permintaan.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";

  const a = Buffer.from(given);
  const b = Buffer.from(secret ?? "");
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const [expired, sessionsCleaned] = await Promise.all([
      expireOverdueBookings(),
      cleanupExpiredSessions(),
    ]);
    return NextResponse.json({ expired, sessionsCleaned });
  } catch (error) {
    logger.error("cron expire-bookings failed", { error });
    return NextResponse.json({ message: "Gagal memproses cron job." }, { status: 500 });
  }
}

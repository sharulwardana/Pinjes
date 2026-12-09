import { z } from "zod";
import { route, ok } from "@/server/api";
import { db } from "@/server/db";

const markReadSchema = z.object({ id: z.string().min(1).optional() });

export const GET = route({ auth: true }, async ({ user }) => {
  const [items, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db.notification.count({
      where: { userId: user.id, readAt: null },
    }),
  ]);

  return ok({ items, unreadCount });
});

export const POST = route({ auth: true }, async ({ req, user }) => {
  const raw = await req.text();
  let id: string | undefined;
  if (raw.trim()) {
    const parsed = markReadSchema.safeParse(JSON.parse(raw));
    if (parsed.success) id = parsed.data.id;
  }

  const now = new Date();
  if (id) {
    await db.notification.updateMany({
      where: { id, userId: user.id, readAt: null },
      data: { readAt: now },
    });
    return ok({}, "Notifikasi ditandai telah dibaca.");
  }

  await db.notification.updateMany({
    where: { userId: user.id, readAt: null },
    data: { readAt: now },
  });

  return ok({}, "Semua notifikasi ditandai telah dibaca.");
});

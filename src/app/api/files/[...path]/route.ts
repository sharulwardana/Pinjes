import { route } from "@/server/api";
import { RATE_LIMITS } from "@/server/rate-limit";
import { readUpload, resolveUploadPath, UPLOAD_KINDS } from "@/server/uploads";
import { canViewPrivateFile } from "@/server/services/file-access";
import { NextResponse } from "next/server";

const notFound = () => new NextResponse("Not Found", { status: 404 });

export const GET = route<{ path?: string[] | string }>(
  { rateLimit: RATE_LIMITS.get },
  async ({ params, user }) => {
    const rawPath = params.path;
    const relativePath = Array.isArray(rawPath) ? rawPath.join("/") : rawPath;

    if (!relativePath) return notFound();

    const resolved = resolveUploadPath(relativePath);
    if (!resolved) return notFound();

    const isPublic = UPLOAD_KINDS[resolved.kind].public;

    // Cek autentikasi dan hak akses SEBELUM membaca bytes dari S3/disk
    // agar tidak terjadi oracle keberadaan file privat maupun pembacaan S3 tanpa izin.
    if (!isPublic) {
      if (!user) return new NextResponse("Unauthorized", { status: 401 });
      const allowed = await canViewPrivateFile(
        { id: user.id, role: user.role },
        relativePath,
      );
      if (!allowed) return notFound();
    }

    const file = await readUpload(relativePath);
    if (!file) return notFound();

    const headers: Record<string, string> = {
      "Content-Type": file.mimeType,
      "Cache-Control": isPublic
        ? "public, max-age=31536000, immutable"
        : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Last-Modified": file.mtime.toUTCString(),
    };

    if (file.mimeType === "application/pdf") {
      headers["Content-Disposition"] = "attachment";
    }

    return new NextResponse(new Uint8Array(file.buf), { headers });
  },
);

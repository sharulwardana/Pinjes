const PUBLIC_PREFIXES = ["product/", "store-logo/", "store-cover/", "review/"];

/**
 * URL for a stored upload path.
 * Public asset kinds can load directly from NEXT_PUBLIC_S3_PUBLIC_URL when configured;
 * private files always go through /api/files with server authorization.
 */
export function fileUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const cdnBase = process.env.NEXT_PUBLIC_S3_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (cdnBase && PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return `${cdnBase}/${path}`;
  }
  return `/api/files/${path}`;
}

export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp";
export const ACCEPT_PROOF = "image/jpeg,image/png,image/webp,application/pdf";
// Batas default 4 MB agar aman di bawah limit payload 4.5 MB Vercel Serverless Functions.
export const MAX_UPLOAD_MB = 4;

/** Validasi file di sisi klien sebelum dikirim ke server. */
export function validateUploadFile(file: File, allowPdf = false): string | null {
  if (file.size === 0) return "File kosong. Pilih file lain.";
  const maxBytes = MAX_UPLOAD_MB * 1024 * 1024;
  if (file.size > maxBytes) {
    return `Ukuran file maksimal ${MAX_UPLOAD_MB} MB.`;
  }
  const allowedMimes = allowPdf
    ? ["image/jpeg", "image/png", "image/webp", "application/pdf"]
    : ["image/jpeg", "image/png", "image/webp"];
  if (file.type && !allowedMimes.includes(file.type)) {
    return allowPdf ? "Format file harus JPG, PNG, WebP, atau PDF." : "Format file harus JPG, PNG, atau WebP.";
  }
  return null;
}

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
export const MAX_UPLOAD_MB = 5;

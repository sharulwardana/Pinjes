import "server-only";
import { mkdir, unlink, writeFile, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { env } from "../env";
import { logger } from "../logger";
import { readS3ConfigFromEnv, s3PutObject, signS3Request, type S3Config } from "./s3-sign";

export interface StorageFile {
  buf: Buffer;
  mimeType: string;
  mtime: Date;
}

export interface StorageProvider {
  name: string;
  save(relativePath: string, buf: Uint8Array, mimeType: string): Promise<void>;
  read(relativePath: string, mimeType: string): Promise<StorageFile | null>;
  delete(relativePath: string): Promise<void>;
  getPublicUrl(relativePath: string): string;
}

class LocalDiskStorageProvider implements StorageProvider {
  name = "local";

  private getAbsPath(relativePath: string): string {
    return path.join(env.uploadDir, relativePath);
  }

  async save(relativePath: string, buf: Uint8Array): Promise<void> {
    const absPath = this.getAbsPath(relativePath);
    await mkdir(path.dirname(absPath), { recursive: true });
    await writeFile(absPath, buf, { flag: "wx" });
  }

  async read(relativePath: string, mimeType: string): Promise<StorageFile | null> {
    const absPath = this.getAbsPath(relativePath);
    try {
      const [buf, info] = await Promise.all([readFile(absPath), stat(absPath)]);
      return { buf, mimeType, mtime: info.mtime };
    } catch {
      return null;
    }
  }

  async delete(relativePath: string): Promise<void> {
    const absPath = this.getAbsPath(relativePath);
    await unlink(absPath).catch(() => {});
  }

  getPublicUrl(relativePath: string): string {
    return `/api/files/${relativePath}`;
  }
}

/**
 * S3-compatible storage driver for AWS S3, Supabase Storage S3, Cloudflare R2, etc.
 * Production fails loudly when S3/R2 is selected but configuration is incomplete.
 */
class S3StorageProvider implements StorageProvider {
  name = "s3";

  constructor(private readonly config: S3Config) {}

  async save(relativePath: string, buf: Uint8Array, mimeType: string): Promise<void> {
    await s3PutObject(this.config, relativePath, buf, mimeType);
  }

  async read(relativePath: string, mimeType: string): Promise<StorageFile | null> {
    const request = signS3Request({ config: this.config, method: "GET", relativePath, mimeType });
    try {
      const res = await fetch(request.url, {
        method: "GET",
        headers: request.headers,
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`S3 GET gagal (${res.status})`);

      const arrayBuf = await res.arrayBuffer();
      const lastModified = res.headers.get("last-modified");
      return {
        buf: Buffer.from(arrayBuf),
        mimeType,
        mtime: lastModified ? new Date(lastModified) : new Date(),
      };
    } catch (error) {
      logger.error("Gagal membaca file dari S3/R2", { error: String(error), path: relativePath });
      throw error;
    }
  }

  async delete(relativePath: string): Promise<void> {
    const request = signS3Request({
      config: this.config,
      method: "DELETE",
      relativePath,
      mimeType: "application/octet-stream",
    });
    const res = await fetch(request.url, {
      method: "DELETE",
      headers: request.headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`S3 DELETE gagal (${res.status})`);
    }
  }

  getPublicUrl(relativePath: string): string {
    return this.config.publicUrl ? `${this.config.publicUrl}/${relativePath}` : `/api/files/${relativePath}`;
  }
}

let cachedProvider: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (cachedProvider) return cachedProvider;

  const s3Config = readS3ConfigFromEnv();
  if (s3Config) {
    cachedProvider = new S3StorageProvider(s3Config);
    return cachedProvider;
  }

  const driver = (process.env.STORAGE_DRIVER ?? "local").toLowerCase();
  if (driver !== "local") {
    throw new Error(`STORAGE_DRIVER tidak dikenal: ${driver}`);
  }

  cachedProvider = new LocalDiskStorageProvider();
  return cachedProvider;
}

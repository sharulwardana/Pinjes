import { createHash, createHmac } from "node:crypto";

export interface S3Config {
  driver: "s3" | "r2";
  bucket: string;
  endpoint: string;
  publicUrl: string;
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
  region: string;
}

export function readS3ConfigFromEnv(): S3Config | null {
  const driver = (process.env.STORAGE_DRIVER ?? "local").toLowerCase();
  if (driver !== "s3" && driver !== "r2") return null;

  const bucket = process.env.S3_BUCKET?.trim() ?? "";
  const endpoint = (process.env.S3_ENDPOINT?.trim() ?? "").replace(/\/+$/, "");
  const publicUrl = (process.env.S3_PUBLIC_URL?.trim() ?? "").replace(/\/+$/, "");
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? "";
  const sessionToken = process.env.S3_SESSION_TOKEN?.trim() ?? "";
  const region = process.env.S3_REGION?.trim() || (driver === "r2" ? "auto" : "us-east-1");

  const missing = [
    ["S3_BUCKET", bucket],
    ["S3_ENDPOINT", endpoint],
    ["S3_ACCESS_KEY_ID", accessKeyId],
    ["S3_SECRET_ACCESS_KEY", secretAccessKey],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length) {
    throw new Error(`Konfigurasi storage ${driver.toUpperCase()} belum lengkap: ${missing.join(", ")}.`);
  }

  return {
    driver,
    bucket,
    endpoint,
    publicUrl,
    accessKeyId,
    secretAccessKey,
    sessionToken,
    region,
  };
}

function hmac(key: Uint8Array | string, value: string): Buffer {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

function sha256Hex(value: Uint8Array | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function encodeRFC3986(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeKey(relativePath: string): string {
  return relativePath.split("/").map(encodeRFC3986).join("/");
}

function awsDate(date = new Date()): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString();
  return {
    amzDate: iso.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z"),
    dateStamp: iso.slice(0, 10).replace(/-/g, ""),
  };
}

export interface SignedS3Request {
  url: string;
  headers: Record<string, string>;
}

export function signS3Request({
  config,
  method,
  relativePath,
  mimeType,
  body,
  date = new Date(),
}: {
  config: S3Config;
  method: "GET" | "PUT" | "DELETE";
  relativePath: string;
  mimeType: string;
  body?: Uint8Array;
  date?: Date;
}): SignedS3Request {
  const base = new URL(config.endpoint);
  const prefix = base.pathname.replace(/\/+$/, "");
  const pathname = `${prefix}/${encodeRFC3986(config.bucket)}/${encodeKey(relativePath)}` || "/";
  const url = new URL(base.origin);
  url.pathname = pathname;

  const { amzDate, dateStamp } = awsDate(date);
  const payloadHash = sha256Hex(body ?? new Uint8Array());
  const host = url.host;

  const headerMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (body !== undefined) headerMap["content-type"] = mimeType;
  if (config.sessionToken) headerMap["x-amz-security-token"] = config.sessionToken;

  const canonicalHeaders = Object.keys(headerMap)
    .sort()
    .map((key) => `${key}:${headerMap[key].trim()}\n`)
    .join("");
  const signedHeaders = Object.keys(headerMap).sort().join(";");
  const canonicalRequest = [
    method,
    pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const service = "s3";
  const credentialScope = `${dateStamp}/${config.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  return {
    url: url.toString(),
    headers: {
      ...headerMap,
      Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
  };
}

export async function s3PutObject(
  config: S3Config,
  relativePath: string,
  buf: Uint8Array,
  mimeType: string,
): Promise<void> {
  const request = signS3Request({ config, method: "PUT", relativePath, mimeType, body: buf });
  const res = await fetch(request.url, {
    method: "PUT",
    headers: request.headers,
    body: Buffer.from(buf),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`S3 PUT gagal (${res.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
  }
}

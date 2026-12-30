import "server-only";

/**
 * Where practice intro videos are kept.
 * - On Cloudflare: the R2 bucket bound as VIDEOS in wrangler.jsonc.
 * - Elsewhere (local development and tests): the .data/videos folder.
 */

export const MAX_VIDEO_BYTES = 95 * 1024 * 1024; // Cloudflare refuses request bodies over 100 MB
export const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };

type Stored = { body: ReadableStream; size: number; contentType: string; range?: { start: number; end: number } };

type R2Like = {
  put(key: string, value: ReadableStream, opts: { httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string, opts?: { range?: { offset: number; length: number } }): Promise<{ body: ReadableStream; size: number; httpMetadata?: { contentType?: string } } | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
};

const onCloudflare = process.env.DEPLOY_TARGET === "cloudflare";

async function bucket(): Promise<R2Like | null> {
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const { env } = await getCloudflareContext({ async: true });
  return ((env as { VIDEOS?: R2Like }).VIDEOS ?? null) as R2Like | null;
}

/** False on Cloudflare until the R2 bucket is connected. */
export async function videoStorageReady() {
  return onCloudflare ? Boolean(await bucket()) : true;
}

const localPath = async (key: string) => {
  const path = await import("node:path");
  return path.join(process.cwd(), ".data", "videos", key.replace(/[^a-z0-9._-]/gi, "_"));
};

/** Store an upload, refusing it if it turns out longer than `size` bytes. */
export async function putVideo(key: string, body: ReadableStream<Uint8Array>, size: number, contentType: string) {
  if (onCloudflare) {
    const b = await bucket();
    if (!b) throw new Error("Video storage isn't connected.");
    // R2 needs to know the length up front. FixedLengthStream also errors if the body is longer or shorter.
    const { readable, writable } = new (globalThis as unknown as { FixedLengthStream: new (n: number) => TransformStream }).FixedLengthStream(size);
    const piping = body.pipeTo(writable);
    await Promise.all([b.put(key, readable, { httpMetadata: { contentType } }), piping]);
    return;
  }
  const fs = await import("node:fs");
  const { Readable } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const file = await localPath(key);
  await fs.promises.mkdir((await import("node:path")).dirname(file), { recursive: true });
  let seen = 0;
  const counter = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, ctl) {
      seen += chunk.byteLength;
      if (seen > size) return ctl.error(new Error("Upload is larger than it said."));
      ctl.enqueue(chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body.pipeThrough(counter) as import("node:stream/web").ReadableStream), fs.createWriteStream(file));
    if (seen !== size) throw new Error("Upload was cut short.");
  } catch (e) {
    await fs.promises.rm(file, { force: true });
    throw e;
  }
}

/** Read a stored video, optionally one byte range of it (for seeking in the player). */
export async function getVideo(key: string, range?: { start: number; end?: number }): Promise<Stored | null> {
  if (onCloudflare) {
    const b = await bucket();
    if (!b) return null;
    const head = await b.head(key);
    if (!head) return null;
    const r = clampRange(range, head.size);
    const obj = await b.get(key, r ? { range: { offset: r.start, length: r.end - r.start + 1 } } : undefined);
    if (!obj) return null;
    return { body: obj.body, size: head.size, contentType: obj.httpMetadata?.contentType ?? "video/mp4", range: r };
  }
  const fs = await import("node:fs");
  const { Readable } = await import("node:stream");
  const file = await localPath(key);
  const stat = await fs.promises.stat(file).catch(() => null);
  if (!stat) return null;
  const r = clampRange(range, stat.size);
  const stream = fs.createReadStream(file, r ? { start: r.start, end: r.end } : undefined);
  const ext = key.split(".").pop() ?? "mp4";
  const contentType = Object.entries(VIDEO_TYPES).find(([, e]) => e === ext)?.[0] ?? "video/mp4";
  return { body: Readable.toWeb(stream) as ReadableStream, size: stat.size, contentType, range: r };
}

export async function deleteVideo(key: string) {
  if (onCloudflare) {
    const b = await bucket();
    if (b) await b.delete(key);
    return;
  }
  const fs = await import("node:fs");
  await fs.promises.rm(await localPath(key), { force: true });
}

function clampRange(range: { start: number; end?: number } | undefined, size: number) {
  if (!range || size === 0) return undefined;
  const start = Math.min(Math.max(0, range.start), size - 1);
  const end = Math.min(range.end ?? size - 1, size - 1);
  return end >= start ? { start, end } : undefined;
}

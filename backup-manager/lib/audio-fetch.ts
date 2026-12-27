import { createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export interface AudioArchiveResult {
  path: string;
  size: number;
  fileCount: number;
  totalBytes: number;
  manifestSha256: string | null;
}

export async function fetchAudioArchive(args: {
  backendUrl: string;
  secret: string | undefined;
  outputPath: string;
  fetchImpl?: typeof fetch;
}): Promise<AudioArchiveResult> {
  if (!args.secret) throw new Error("BACKUP_API_SECRET is not configured");
  const fetchFn = args.fetchImpl ?? fetch;
  const url = new URL("/internal/backup/audio-archive", args.backendUrl);
  const response = await fetchFn(url, { headers: { "X-Backup-Secret": args.secret } });
  if (!response.ok) throw new Error(`Backend audio export failed with status ${response.status}`);
  if (!response.body) throw new Error("Backend audio export returned no body");
  const fileCountRaw = response.headers.get("x-backup-file-count");
  const totalBytesRaw = response.headers.get("x-backup-total-bytes");
  const fileCount = fileCountRaw === null ? NaN : Number.parseInt(fileCountRaw, 10);
  if (!Number.isFinite(fileCount)) throw new Error("Backend audio export is missing a valid file count");
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(args.outputPath, { flags: "w" }));
  const info = await stat(args.outputPath);
  return {
    path: args.outputPath,
    size: info.size,
    fileCount,
    totalBytes: totalBytesRaw === null ? 0 : Number.parseInt(totalBytesRaw, 10) || 0,
    manifestSha256: response.headers.get("x-backup-manifest-sha256"),
  };
}

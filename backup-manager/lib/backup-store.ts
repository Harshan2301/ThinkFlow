import { GetObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { createR2Client, r2ConfigFromEnv } from "./r2";
import { BackupManifest, BackupOverview, summarizeManifests, validateManifest } from "./manifest";

export async function getBackupOverview(): Promise<BackupOverview> {
  let config;
  try {
    config = r2ConfigFromEnv();
  } catch {
    return {
      ...summarizeManifests([]),
      configured: false,
      alerts: ["Cloud storage is not configured"],
    };
  }

  const client = createR2Client(config);
  try {
    const listed = await client.send(
      new ListObjectsV2Command({ Bucket: config.bucket, Prefix: "thinkflow-backups/manifests/" }),
    );
    const contents = [...(listed.Contents ?? [])].sort(
      (a, b) => (b.LastModified?.getTime() ?? 0) - (a.LastModified?.getTime() ?? 0),
    );
    const manifests: BackupManifest[] = [];
    for (const item of contents.slice(0, 50)) {
      if (!item.Key) continue;
      try {
        const obj = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: item.Key }));
        const text = await obj.Body?.transformToString("utf-8");
        if (text) manifests.push(validateManifest(JSON.parse(text)));
      } catch {
        // Skip malformed manifest objects; the dashboard surfaces the valid history.
      }
    }
    return summarizeManifests(manifests);
  } finally {
    client.destroy();
  }
}

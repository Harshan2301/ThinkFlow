import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

export function r2ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): R2Config {
  const accountId = env.R2_ACCOUNT_ID;
  const accessKeyId = env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
  const bucket = env.R2_BUCKET;
  const missing = [
    !accountId && "R2_ACCOUNT_ID",
    !accessKeyId && "R2_ACCESS_KEY_ID",
    !secretAccessKey && "R2_SECRET_ACCESS_KEY",
    !bucket && "R2_BUCKET",
  ].filter(Boolean);
  if (missing.length) throw new Error(`Missing R2 environment variables: ${missing.join(", ")}`);
  return { accountId: accountId!, accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey!, bucket: bucket! };
}

export function createR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

export async function verifyUploadedObject(args: {
  client: S3Client;
  bucket: string;
  key: string;
  expectedSize: number;
  expectedSha256: string;
}): Promise<{ size: number; sha256: string }> {
  const head = await args.client.send(new HeadObjectCommand({ Bucket: args.bucket, Key: args.key }));
  const remoteSize = Number(head.ContentLength ?? -1);
  if (remoteSize !== args.expectedSize) {
    throw new Error("Uploaded object size verification failed");
  }
  const remoteSha = head.Metadata?.sha256;
  if (!remoteSha) {
    throw new Error("Uploaded object SHA-256 metadata is missing");
  }
  if (remoteSha.toLowerCase() !== args.expectedSha256.toLowerCase()) {
    throw new Error("Uploaded object SHA-256 verification failed");
  }
  return { size: remoteSize, sha256: args.expectedSha256 };
}

export async function uploadEncryptedFile(args: {
  client: S3Client;
  bucket: string;
  key: string;
  localPath: string;
  contentType: string;
  sha256: string;
}): Promise<{ size: number; sha256: string }> {
  const upload = new Upload({
    client: args.client,
    params: {
      Bucket: args.bucket,
      Key: args.key,
      Body: createReadStream(args.localPath),
      ContentType: args.contentType,
      Metadata: { sha256: args.sha256 },
    },
  });
  await upload.done();
  const localInfo = await stat(args.localPath);
  return verifyUploadedObject({
    client: args.client,
    bucket: args.bucket,
    key: args.key,
    expectedSize: localInfo.size,
    expectedSha256: args.sha256,
  });
}

export async function uploadManifestText(args: {
  client: S3Client;
  bucket: string;
  key: string;
  body: string;
}): Promise<{ size: number }> {
  const upload = new Upload({
    client: args.client,
    params: {
      Bucket: args.bucket,
      Key: args.key,
      Body: Buffer.from(args.body, "utf8"),
      ContentType: "application/json",
    },
  });
  await upload.done();
  const head = await args.client.send(new HeadObjectCommand({ Bucket: args.bucket, Key: args.key }));
  const size = Number(head.ContentLength ?? -1);
  if (size !== Buffer.byteLength(args.body, "utf8")) {
    throw new Error("Uploaded manifest size verification failed");
  }
  return { size };
}

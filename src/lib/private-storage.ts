import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

let client: S3Client | undefined;

function storage() {
  const { OCI_S3_ENDPOINT: endpoint, OCI_HOME_REGION: region, OCI_PRIVATE_BUCKET: bucket,
    OCI_ACCESS_KEY_ID: accessKeyId, OCI_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("Private file storage is unavailable");
  }
  client ??= new S3Client({
    endpoint, region, forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED"
  });
  return { client, bucket };
}

export const privateFilePrefix = "/api/files/";
export const privateFileKeyPattern = /^[a-z-]+\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(?:\.[a-z0-9]{1,10})?$/;

export async function storePrivateFile(file: File, folder: string) {
  const { client, bucket } = storage();
  const extension = file.name.toLowerCase().match(/\.[a-z0-9]{1,10}$/)?.[0] ?? "";
  const key = folder + "/" + randomUUID() + extension;
  const body = Buffer.from(await file.arrayBuffer());
  const imageType = body.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "image/png"
    : body[0] === 255 && body[1] === 216 && body[2] === 255 ? "image/jpeg" : null;
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: key, Body: body, ContentType: imageType ?? "application/octet-stream",
    ContentDisposition: imageType ? "inline" : "attachment", CacheControl: "private, no-store"
  }));
  return { secure_url: privateFilePrefix + key, public_id: key };
}

export async function privateDownloadUrl(key: string) {
  const { client, bucket } = storage();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 60 });
}

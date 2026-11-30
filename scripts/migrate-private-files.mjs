import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

// Without --apply this reads only database references and prints aggregate counts.
const apply = process.argv.includes("--apply");
function env(name) {
  if (!process.env[name]) throw new Error("Missing " + name);
  return process.env[name];
}
const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false }
});
const cloud = env("CLOUDINARY_CLOUD_NAME");
const bucket = apply && env("OCI_PRIVATE_BUCKET");
const s3 = apply && new S3Client({
  endpoint: env("OCI_S3_ENDPOINT"), region: env("OCI_HOME_REGION"), forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
  credentials: { accessKeyId: env("OCI_ACCESS_KEY_ID"), secretAccessKey: env("OCI_SECRET_ACCESS_KEY") }
});
const fields = [
  ["marketplace_requests", "drawing_urls", "rfq-documents"],
  ["vendor_quotes", "attachment_url", "quote-documents"],
  ["project_milestones", "attachment_urls", "milestone-proof"],
  ["project_messages", "attachment_urls", "project-messages"],
  ["quick_bookings", "images", "quick-booking-images"],
  ["vendors", "id_proof_url", "vendor-id-proof"],
  ["vendors", "verification_documents", "vendor-id-proof"],
  ["vendor_notifications", "quote_file_urls", "quote-documents"],
  ["projects", "proforma_invoice_url", "invoices"]
];
const hash = data => createHash("sha256").update(data).digest("hex");
function legacyUrl(value) {
  if (typeof value !== "string" || value.startsWith("/api/files/")) return null;
  try {
    const url = new URL(value);
    if (url.origin === "https://res.cloudinary.com" && url.pathname.split("/")[1] === cloud) return url;
  } catch { /* Report unmapped references for manual review. */ }
  return null;
}
async function copyVerified(url, folder) {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(90000) });
  if (!res.ok || !res.body) throw new Error("Legacy object could not be read");
  const chunks = [];
  let length = 0;
  for await (const chunk of res.body) {
    length += chunk.length;
    if (length > 64 * 1024 * 1024) throw new Error("Legacy object needs a streaming migration");
    chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);
  const digest = hash(body);
  // Derive a stable, URL-safe identifier so retrying reuses the same verified object.
  const id = hash(url.href + digest);
  const key = folder + "/" + [id.slice(0,8),id.slice(8,12),"4"+id.slice(13,16),"8"+id.slice(17,20),id.slice(20,32)].join("-")
    + (url.pathname.toLowerCase().match(/\.[a-z0-9]{1,10}$/)?.[0] ?? "");
  await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body,
    ContentType: "application/octet-stream", ContentDisposition: "attachment", CacheControl: "private, no-store" }));
  const copy = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (hash(await copy.Body.transformToByteArray()) !== digest) throw new Error("Object verification failed");
  return "/api/files/" + key;
}
for (const [table, field, folder] of fields) {
  let after, legacy = 0, other = 0, changed = 0;
  for (;;) {
    let query = db.from(table).select("id," + field).order("id").limit(100);
    if (after) query = query.gt("id", after);
    const page = await query;
    if (page.error?.code === "42703" && field === "proforma_invoice_url") break;
    if (page.error) throw new Error("Inventory failed for " + table);
    if (!page.data.length) break;
    for (const row of page.data) {
      const original = row[field];
      const values = Array.isArray(original) ? original : [original];
      const next = [];
      for (const value of values) {
        const url = legacyUrl(value);
        if (url) legacy++;
        else if (value && !value.startsWith("/api/files/")) other++;
        next.push(url && apply ? await copyVerified(url, folder) : value);
      }
      if (apply && next.some((v,i) => v !== values[i])) {
        const updated = Array.isArray(original) ? next : next[0];
        // Check the old value as well as the primary key to preserve concurrent edits.
        const expected = Array.isArray(original)
          ? "{" + original.map(v => '"' + v.replaceAll("\\","\\\\").replaceAll('"','\\"') + '"').join(",") + "}" : original;
        const result = await db.from(table).update({ [field]: updated }).eq("id",row.id).eq(field,expected).select("id").maybeSingle();
        if (result.error || !result.data) throw new Error("Record changed or update failed in " + table + ". Rerun migration.");
        changed++;
      }
    }
    after = page.data.at(-1).id;
  }
  console.log(table + "." + field, { legacy, other, rowsUpdated: changed });
  if (other) process.exitCode = 2;
}

import { cloudinary } from "@/lib/cloudinary";
import { storePrivateFile } from "@/lib/private-storage";

export const uploadFolders = {
  vendorLogos: "vendor-logos",
  vendorFactory: "vendor-factory",
  vendorIdProof: "vendor-id-proof",
  rfqDocuments: "rfq-documents",
  quoteDocuments: "quote-documents",
  quickBookingImages: "quick-booking-images",
  milestoneProof: "milestone-proof",
  projectMessages: "project-messages"
} as const;

export type UploadFolder = (typeof uploadFolders)[keyof typeof uploadFolders];

export type UploadedFile = {
  secure_url: string;
  public_id: string;
};

export async function uploadFile(file: File, folder: UploadFolder): Promise<UploadedFile> {
  if (file.size <= 0 || file.size > 20 * 1024 * 1024) throw new Error("Upload a file between 1 byte and 20 MiB");
  if (folder !== uploadFolders.vendorLogos && folder !== uploadFolders.vendorFactory) {
    return storePrivateFile(file, folder);
  }
  const buffer = Buffer.from(await file.arrayBuffer());

  return new Promise<UploadedFile>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp", "gif", "avif"]
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Cloudinary upload failed"));
          return;
        }

        resolve({
          secure_url: result.secure_url,
          public_id: result.public_id
        });
      }
    );

    stream.end(buffer);
  });
}

export async function uploadFiles(files: File[], folder: UploadFolder) {
  const realFiles = files.filter((file) => file.size > 0);
  const uploads: UploadedFile[] = [];
  for (const file of realFiles) uploads.push(await uploadFile(file, folder));
  return uploads;
}

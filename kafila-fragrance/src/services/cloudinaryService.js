import { cloudinaryConfig } from "../config/env";

const UPLOAD_PRESET = "kafila_unsigned";

export async function uploadImage(file, folder = "kafila-products") {
  if (!file) throw new Error("Choose an image to upload.");
  if (!cloudinaryConfig.cloudName) {
    throw new Error("Cloudinary is not configured. Set its cloud name.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);
  formData.append("folder", folder);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    { method: "POST", body: formData },
  );
  const result = await response.json();
  if (!response.ok) {
    console.error("Cloudinary upload failed:", result);
    throw new Error(result.error?.message || "Image upload failed.");
  }
  if (!result.secure_url) {
    throw new Error(result.error?.message || "Image upload failed.");
  }
  return result.secure_url;
}
import { cloudinaryConfig } from "../config/env";

export function getCloudinaryProductImageUrl(imageUrl) {
  const uploadedUrl = String(imageUrl || "");
  const allowedCloudinaryPrefix = cloudinaryConfig.cloudName
    ? `https://res.cloudinary.com/${cloudinaryConfig.cloudName}/image/upload/`
    : "";
  return allowedCloudinaryPrefix && uploadedUrl.startsWith(allowedCloudinaryPrefix) ? uploadedUrl : "";
}

export function getProductImageUrl(product) {
  const uploadedUrl = getCloudinaryProductImageUrl(product.imageUrl);
  if (uploadedUrl) return uploadedUrl;
  if (/vilora/i.test(product.name || "")) return "/images/vilora.png";
  if (/vincent/i.test(product.name || "")) return "/images/vincent.png";
  return "";
}

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = "kafila_unsigned";
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Map([
  ["image/jpeg", [".jpg", ".jpeg"]],
  ["image/png", [".png"]],
  ["image/webp", [".webp"]],
]);

export function optimizeCloudinaryUrl(url, width = 480) {
  if (typeof url !== "string" || !url) return url;
  const match = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  if (!match) return url;
  const firstSegment = match[2].split("/")[0] || "";
  if (/^[a-z]{1,3}_[^,/]+(?:,|$)/i.test(firstSegment)) return url;
  const safeWidth = Math.max(1, Math.round(Number(width) || 480));
  return `${match[1]}f_auto,q_auto,w_${safeWidth},c_limit/${match[2]}`;
}

export async function uploadCloudinaryImage(file, { ownerId, storeId } = {}) {
  if (!file) throw new Error("Choose an image first.");
  const fileName = String(file.name || "");
  const dotIndex = fileName.lastIndexOf(".");
  const extension = dotIndex > 0 ? fileName.slice(dotIndex).toLowerCase() : "";
  const allowedExtensions = ALLOWED_TYPES.get(file.type);
  if (!allowedExtensions || (extension && !allowedExtensions.includes(extension))) {
    throw new Error("Choose a JPG, JPEG, PNG, or WebP image.");
  }
  if (file.size > MAX_FILE_SIZE) throw new Error("Image must be 5 MB or smaller.");
  if (!CLOUD_NAME) throw new Error("Cloudinary is not configured. Add VITE_CLOUDINARY_CLOUD_NAME.");
  if (!ownerId && !storeId) throw new Error("An owner or store ID is required to associate this upload.");

  const scope = storeId || `owners/${ownerId}/store-profile`;
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", UPLOAD_PRESET);
  body.append("folder", `kafila-products/${scope}`);
  body.append("public_id", crypto.randomUUID());
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body },
  );
  const result = await response.json();
  if (!response.ok) {
    console.error("Cloudinary upload failed:", result);
    throw new Error(result.error?.message || "Image upload failed.");
  }
  if (!result.secure_url || !result.public_id) {
    throw new Error("Cloudinary returned an incomplete upload response.");
  }
  return { secureUrl: result.secure_url, publicId: result.public_id };
}

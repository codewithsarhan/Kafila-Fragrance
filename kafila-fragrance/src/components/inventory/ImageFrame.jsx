import { optimizeCloudinaryUrl } from "../../lib/cloudinary";

export default function ImageFrame({ product }) {
  const imageUrl = product?.imageUrl ? optimizeCloudinaryUrl(product.imageUrl, 480) : "";
  const initial = String(product?.name || "K").trim().slice(0, 1).toUpperCase() || "K";
  return (
    <div className="image-frame daraz-image-frame">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={product?.name || "Product image"}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <div className="image-placeholder">{initial}</div>
      )}
    </div>
  );
}

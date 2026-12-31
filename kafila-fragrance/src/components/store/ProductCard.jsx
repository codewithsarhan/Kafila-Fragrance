import { Link } from "react-router-dom";
import { ShoppingBag, Star } from "lucide-react";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import { formatPKR } from "../../lib/format";
import { useCart } from "../../context/CartContext";
import { useToast } from "../common/Toast";

export default function ProductCard({ product, rating = { avg: 0, count: 0 } }) {
  const { addToCart } = useCart();
  const toast = useToast();
  const stockQty = Math.max(0, Number(product.stockQty || 0));
  const inStock = stockQty > 0;
  const imgUrl = product.imageUrl ? optimizeCloudinaryUrl(product.imageUrl, 480) : "";

  function handleAdd(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!inStock) return;
    const added = addToCart(product, 1);
    if (added) toast(`${product.name} added to cart.`);
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141418] transition duration-200 hover:-translate-y-0.5 hover:border-[#C8A24A]/45">
      <Link to={`/product/${product.id}`} className="relative block aspect-square w-full overflow-hidden bg-[#0B0B0D]">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif-luxury text-5xl text-[#C8A24A]/40">
            K
          </div>
        )}
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm ${
            inStock
              ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
              : "bg-red-500/20 text-red-300 ring-1 ring-red-400/30"
          }`}
        >
          {inStock ? "In stock" : "Out of stock"}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/product/${product.id}`} className="min-w-0 flex-1">
            <h3 className="truncate font-serif-luxury text-base font-semibold text-[#F7F4EE] transition group-hover:text-[#DFBC68]">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between gap-2">
          <strong className="text-base font-bold text-[#C8A24A]">{formatPKR(product.price)}</strong>
          <span className="inline-flex items-center gap-1 text-xs text-[#A8A29A]">
            <Star className={`h-3.5 w-3.5 ${rating.count > 0 ? "fill-[#C8A24A] text-[#C8A24A]" : "text-[#6B665F]"}`} />
            {rating.count > 0 ? `${rating.avg.toFixed(1)} (${rating.count})` : "New"}
          </span>
        </div>

        <p className="clamp-2 min-h-[2.4rem] text-xs leading-relaxed text-[#A8A29A]">
          {product.description || "Signature Kafila fragrance crafted for a lasting impression."}
        </p>

        <div className="mt-auto flex items-center gap-2 pt-2">
          <button
            type="button"
            disabled={!inStock}
            onClick={handleAdd}
            className="btn-gold w-full py-2 text-xs"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {inStock ? "Add to Cart" : "Out of stock"}
          </button>
        </div>
      </div>
    </article>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import ProductCard from "../../components/store/ProductCard";
import Loader from "../../components/common/Loader";
import { computeProductRatings, subscribeAllReviews, subscribeProducts } from "../../lib/storefrontData";

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const stopProducts = subscribeProducts(
      (items) => {
        setProducts(items.filter((item) => !item.archived));
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    const stopReviews = subscribeAllReviews(setReviews, () => {});
    return () => {
      stopProducts();
      stopReviews();
    };
  }, []);

  const ratingsMap = useMemo(() => computeProductRatings(reviews), [reviews]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((item) => {
      const matchesQuery =
        !q ||
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q);
      const matchesStock = !inStockOnly || Number(item.stockQty || 0) > 0;
      return matchesQuery && matchesStock;
    });
  }, [products, search, inStockOnly]);

  function handleSearchChange(value) {
    setSearch(value);
    const next = new URLSearchParams(searchParams);
    if (value.trim()) next.set("q", value);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Kafila Collection</p>
          <h1 className="mt-1 font-serif-luxury text-4xl font-semibold text-[#F7F4EE]">Shop Perfumes</h1>
          <p className="mt-1 text-sm text-[#A8A29A]">{filtered.length} {filtered.length === 1 ? "fragrance" : "fragrances"} available</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29A]" />
            <input
              type="search"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Search name or notes…"
              className="luxury-input pl-9"
              aria-label="Search fragrances"
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#141418] px-3 py-2.5 text-xs font-medium text-[#F7F4EE]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(event) => setInStockOnly(event.target.checked)}
              className="accent-[#C8A24A]"
            />
            In stock only
          </label>
        </div>
      </div>

      {loading && <Loader label="Loading perfumes…" />}
      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          Could not load products: {error}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              rating={ratingsMap.get(product.id) || { avg: 0, count: 0 }}
            />
          ))}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="gold-card p-12 text-center">
          <p className="font-serif-luxury text-xl text-[#F7F4EE]">No matching fragrances</p>
          <p className="mt-2 text-sm text-[#A8A29A]">Clear your search or filters to view all perfumes.</p>
          <button
            type="button"
            onClick={() => { handleSearchChange(""); setInStockOnly(false); }}
            className="btn-outline-luxury mt-4"
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}

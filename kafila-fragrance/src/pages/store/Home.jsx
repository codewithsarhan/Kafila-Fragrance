import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Search, Sparkles, ShieldCheck, Truck } from "lucide-react";
import ProductCard from "../../components/store/ProductCard";
import Loader from "../../components/common/Loader";
import { computeProductRatings, subscribeAllReviews, subscribeProducts } from "../../lib/storefrontData";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { brand } from "../../config/brand";

export default function Home() {
  const { settings } = useStoreSettings();
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [search, setSearch] = useState("");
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
    if (!q) return products;
    return products.filter(
      (p) =>
        String(p.name || "").toLowerCase().includes(q) ||
        String(p.description || "").toLowerCase().includes(q),
    );
  }, [products, search]);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#0B0B0D]">
        <img
          src="/images/hero-duo.png"
          alt="Kafila Fragrance signature duo — Vilora and Vincent"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/80 to-[#0B0B0D]/30" />
        <div className="relative mx-auto flex min-h-[480px] max-w-7xl flex-col justify-center px-4 py-16 sm:px-6 lg:min-h-[540px] lg:px-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#C8A24A]/40 bg-[#C8A24A]/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFBC68]">
            <Sparkles className="h-3.5 w-3.5" />
            {settings.storeName || brand.name}
          </span>
          <h1 className="mt-5 max-w-xl font-serif-luxury text-4xl font-semibold leading-tight tracking-tight text-[#F7F4EE] sm:text-5xl lg:text-6xl">
            Two moods.{" "}
            <span className="text-[#C8A24A]">One signature.</span>
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-[#A8A29A]">
            {settings.tagline || brand.tagline} Discover long-lasting luxury fragrances inspired by warm amber gold and crisp aqua freshness.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/shop" className="btn-gold px-6 py-3">
              Shop Collection <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#collection" className="btn-outline-luxury px-6 py-3">
              Browse Perfumes
            </a>
          </div>
          <div className="mt-10 flex flex-wrap gap-6 text-xs text-[#A8A29A]">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#C8A24A]" /> Delivery in {settings.defaultEta || "2–4 working days"}
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#28A9E0]" /> Verified buyer reviews
            </span>
          </div>
        </div>
      </section>

      {/* Signature Duo Feature */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="group relative overflow-hidden rounded-2xl border border-[#C8A24A]/25 bg-[#141418] p-6 sm:p-8">
            <div className="flex flex-col-reverse items-center gap-6 sm:flex-row">
              <div className="flex-1 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#C8A24A]">Warm Amber · Gold</p>
                <h2 className="mt-2 font-serif-luxury text-3xl font-semibold text-[#F7F4EE]">Vilora</h2>
                <p className="mt-2 text-sm text-[#A8A29A]">Rich golden amber, soft woods, and warm elegance crafted for evenings that linger.</p>
                <Link to="/shop?q=vilora" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#DFBC68] hover:underline">
                  Explore Vilora <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <img
                src="/images/vilora.png"
                alt="Vilora perfume"
                loading="lazy"
                decoding="async"
                className="h-44 w-44 shrink-0 rounded-xl object-cover shadow-lg transition duration-300 group-hover:scale-105"
              />
            </div>
          </div>

          <div className="group relative overflow-hidden rounded-2xl border border-[#28A9E0]/25 bg-[#141418] p-6 sm:p-8">
            <div className="flex flex-col-reverse items-center gap-6 sm:flex-row">
              <div className="flex-1 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#28A9E0]">Crisp Aquatic · Fresh</p>
                <h2 className="mt-2 font-serif-luxury text-3xl font-semibold text-[#F7F4EE]">Vincent</h2>
                <p className="mt-2 text-sm text-[#A8A29A]">Clean citrus, cool ocean air, and effortless musk designed for everyday freshness.</p>
                <Link to="/shop?q=vincent" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#28A9E0] hover:underline">
                  Explore Vincent <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <img
                src="/images/vincent.png"
                alt="Vincent perfume"
                loading="lazy"
                decoding="async"
                className="h-44 w-44 shrink-0 rounded-xl object-cover shadow-lg transition duration-300 group-hover:scale-105"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Collection */}
      <section id="collection" className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Live Collection</p>
            <h2 className="mt-1 font-serif-luxury text-3xl font-semibold text-[#F7F4EE]">Shop Our Perfumes</h2>
          </div>
          <label className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A8A29A]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search perfumes…"
              className="luxury-input pl-9"
              aria-label="Search perfumes"
            />
          </label>
        </div>

        {loading && <Loader label="Loading collection…" />}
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
            <p className="font-serif-luxury text-xl text-[#F7F4EE]">
              {search ? "No matching perfumes found" : "New fragrances arriving soon"}
            </p>
            <p className="mt-2 text-sm text-[#A8A29A]">
              {search ? "Try another keyword or browse the full shop." : "Check back shortly as our owner adds products to the live collection."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

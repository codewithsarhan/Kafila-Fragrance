import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Search } from "lucide-react";
import ProductCard from "../../components/store/ProductCard";
import Loader from "../../components/common/Loader";
import { subscribeProducts } from "../../services/productService";
import { hasFirebaseConfig } from "../../config/env";

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(searchParams.get("scent") || "all");
  const [inStockOnly, setInStockOnly] = useState(false);

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    return subscribeProducts((nextProducts) => {
      setProducts(nextProducts);
      setLoading(false);
    }, (subscriptionError) => {
      setError(subscriptionError.message);
      setLoading(false);
    });
  }, []);

  const activeProducts = products.filter((product) => product.active !== false);
  const categories = useMemo(() => [...new Set(activeProducts.map((product) => product.category).filter(Boolean))], [activeProducts]);
  const filtered = activeProducts.filter((product) => {
    const query = search.trim().toLowerCase();
    const matchesText = !query || [product.name, product.category, product.scentType, product.notes]
      .some((value) => String(value || "").toLowerCase().includes(query));
    const matchesCategory = category === "all" || product.scentType === category || product.category === category;
    return matchesText && matchesCategory && (!inStockOnly || product.inStock);
  });

  function chooseCategory(value) {
    setCategory(value);
    if (value === "all") searchParams.delete("scent");
    else searchParams.set("scent", value);
    setSearchParams(searchParams, { replace: true });
  }

  return (
    <main className="page-main">
      <section className="page-hero"><div className="container"><p className="eyebrow">THE KAFILA COLLECTION</p><h1>Find your <em>signature.</em></h1><p>Explore scents chosen to become part of your story.</p></div></section>
      <section className="container section shop-section">
        <div className="shop-toolbar">
          <label className="search-field"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search fragrances, notes..." aria-label="Search fragrances" /></label>
          <div className="filter-controls">
            <select value={category} onChange={(event) => chooseCategory(event.target.value)} aria-label="Filter by scent or category">
              <option value="all">All fragrances</option><option value="warm">Warm</option><option value="fresh">Fresh</option><option value="woody">Woody</option><option value="sweet">Sweet</option>
              {categories.filter((value) => !["warm", "fresh", "woody", "sweet"].includes(value)).map((value) => <option value={value} key={value}>{value}</option>)}
            </select>
            <label className="stock-filter"><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In stock</label>
          </div>
        </div>
        <div className="results-label"><span>{loading ? "Finding your fragrances..." : `${filtered.length} ${filtered.length === 1 ? "fragrance" : "fragrances"}`}</span><span>Curated for you</span></div>
        {loading && <Loader label="Loading the collection" />}
        {error && <p className="inline-notice" role="alert">Unable to load products from the store: {error}</p>}
        {!loading && !error && filtered.length > 0 && <motion.div className="product-grid" initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: .08 } } }}>{filtered.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</motion.div>}
        {!loading && !error && activeProducts.length === 0 && (
          <div className="shop-signature-grid">
            {[{ name: "VILORA", scent: "warm", image: "/images/vilora.png", theme: "warm" }, { name: "VINCENT 50 ML", scent: "fresh", image: "/images/vincent.png", theme: "cool" }].map((scent) => (
              <motion.article className={`shop-signature-card signature-card-${scent.theme}`} key={scent.name} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
                <img src={scent.image} alt={`${scent.name} fragrance`} onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
                <div><p className="eyebrow">{scent.scent === "warm" ? "WARM AMBER · GOLDEN WOODS" : "AQUATIC · FRESH"}</p><h2>{scent.name}</h2><Link to={`/#signature-duo`} className="signature-link">Discover the signature duo <ArrowRight size={14} /></Link></div>
              </motion.article>
            ))}
          </div>
        )}
        {!loading && !error && filtered.length === 0 && activeProducts.length > 0 && <div className="empty-collection"><h3>No matching fragrances.</h3><p>Try a different search or clear your filters.</p><button className="button button-outline" onClick={() => { setSearch(""); chooseCategory("all"); setInStockOnly(false); }}>Clear filters</button></div>}
      </section>
    </main>
  );
}
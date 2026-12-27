import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import ProductCard from "../../components/store/ProductCard";
import Loader from "../../components/common/Loader";
import { subscribeProducts } from "../../services/productService";
import { hasFirebaseConfig } from "../../config/env";
import { formatCurrency } from "../../lib/format";

export default function Shop() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState("featured");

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

  const categories = useMemo(() => [...new Set(products.map((product) => product.category).filter(Boolean))], [products]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = products.filter((product) => {
      const matchesText = !query || [product.name, product.brand, product.category, product.sku, product.description]
        .some((value) => String(value || "").toLowerCase().includes(query));
      const matchesCategory = category === "all" || product.category === category;
      return matchesText && matchesCategory && (!inStockOnly || product.inStock);
    });
    if (sort === "price-asc") result = [...result].sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [products, search, category, inStockOnly, sort]);

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setInStockOnly(false);
    setSort("featured");
  }

  return (
    <main className="page-main">
      <section className="page-hero"><div className="container"><p className="eyebrow">THE KAFILA COLLECTION</p><h1>Find your <em>signature.</em></h1><p>Explore live products with search, filters, and sorting.</p></div></section>
      <section className="container section shop-section">
        <div className="shop-toolbar">
          <label className="search-field"><Search size={16} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products, brands, categories, SKU..." aria-label="Search products" /></label>
          <div className="filter-controls">
            <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
              <option value="all">All categories</option>
              {categories.map((value) => <option value={value} key={value}>{value}</option>)}
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort products">
              <option value="featured">Featured / Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <label className="stock-filter"><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In Stock Only</label>
          </div>
        </div>
        <div className="results-label"><span>{loading ? "Loading products..." : `${filtered.length} ${filtered.length === 1 ? "product" : "products"}`}</span></div>
        {loading && <Loader label="Loading the collection" />}
        {error && <p className="inline-notice" role="alert">Unable to load products from the store: {error}</p>}
        {!loading && !error && filtered.length > 0 && (
          <motion.div className="product-grid" initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: .08 } } }}>
            {filtered.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
          </motion.div>
        )}
        {!loading && !error && filtered.length === 0 && products.length > 0 && (
          <div className="empty-collection"><h3>No matching products.</h3><p>Try a different search or clear your filters.</p><button className="button button-outline" onClick={clearFilters}>Clear filters</button></div>
        )}
        {!loading && !error && products.length === 0 && (
          <div className="empty-collection"><h3>No products available.</h3><p>Check back soon.</p></div>
        )}
      </section>
    </main>
  );
}

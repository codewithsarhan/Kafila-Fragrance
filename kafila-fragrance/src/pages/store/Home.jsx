import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowRight, Droplets, Sparkles } from "lucide-react";
import ProductCard from "../../components/store/ProductCard";
import KafilaCrest from "../../components/common/KafilaCrest";
import Loader from "../../components/common/Loader";
import { subscribeProducts } from "../../services/productService";
import { hasFirebaseConfig, isAdminUser } from "../../config/env";
import { useAuth } from "../../context/AuthContext";

const signatureDuo = [
  {
    name: "VILORA",
    category: "WARM AMBER · GOLDEN WOODS",
    image: "/images/vilora.png",
    theme: "warm",
    notes: ["Golden amber", "Smoked woods", "Soft spice"],
    scent: "warm",
  },
  {
    name: "VINCENT 50 ML",
    category: "AQUATIC · FRESH",
    image: "/images/vincent.png",
    theme: "cool",
    notes: ["Bright citrus", "Aquatic air", "Clean musk"],
    scent: "fresh",
  },
];

export default function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  const { user } = useAuth();
  const admin = isAdminUser(user);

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
  const liveProducts = activeProducts.filter((product) => product.featured && product.inStock).slice(0, 4);
  const displayProducts = liveProducts.length
    ? liveProducts
    : activeProducts.filter((product) => product.inStock).slice(0, 4);

  return (
    <>
      <section className="hero-duo">
        <motion.img
          className="hero-duo-image"
          src="/images/hero-duo.png"
          alt="VILORA in warm amber light and VINCENT 50 ML in cool aquatic blue"
          onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
          initial={{ scale: 1.06 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: [0.2, 0.7, 0.25, 1] }}
        />
        <div className="hero-duo-shade" />
        <div className="container hero-duo-content">
          <motion.div
            className="hero-duo-copy"
            initial="hidden"
            animate="visible"
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.16, delayChildren: 0.24 } } }}
          >
            <motion.p className="eyebrow" variants={riseIn}><Sparkles size={14} /> THE KAFILA SIGNATURE DUO</motion.p>
            <motion.h1 variants={riseIn}>Two moods.<br /><em>One signature.</em></motion.h1>
            <motion.p className="hero-duo-description" variants={riseIn}>A warm, golden trail. A cool, clear awakening. Meet the two sides of Kafila Fragrance.</motion.p>
            <motion.div className="hero-actions" variants={riseIn}>
              <Link className="button button-gold shimmer-button" to="/shop">Discover the duo <ArrowRight size={16} /></Link>
              <Link className="hero-text-link" to="/#about">Our story <ArrowDownRight size={15} /></Link>
            </motion.div>
            <motion.div className="hero-duo-signature" variants={riseIn}><span /> Made to be remembered</motion.div>
          </motion.div>
          <div className="hero-duo-index"><span>01</span><i /><span>THE SIGNATURE COLLECTION</span></div>
        </div>
        <div className="hero-split-label hero-split-label-warm"><span>01 / WARM</span><b>VILORA</b></div>
        <div className="hero-split-label hero-split-label-cool"><span>02 / AQUATIC</span><b>VINCENT 50 ML</b></div>
      </section>

      <motion.section
        className="signature-section section"
        id="signature-duo"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={staggerIn}
      >
        <div className="container">
          <motion.div className="section-heading signature-heading" variants={riseIn}>
            <div><p className="eyebrow">THE SIGNATURE DUO</p><h2>Choose your <em>element.</em></h2></div>
            <p>Two distinct worlds, composed to leave<br />a lasting impression.</p>
          </motion.div>
          <div className="signature-grid">
            {signatureDuo.map((scent, index) => (
              <motion.article className={`signature-card signature-card-${scent.theme}`} key={scent.name} variants={riseIn}>
                <Link to={`/shop?scent=${scent.scent}`} className="signature-image-link" aria-label={`Explore ${scent.name}`}>
                  <motion.img
                    className="signature-image"
                    src={scent.image}
                    alt={`${scent.name} fragrance`}
                    loading="lazy"
                    onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: index * 0.35 }}
                  />
                  <span className="signature-number">0{index + 1}</span>
                  <span className="signature-view"><ArrowRight size={16} /></span>
                </Link>
                <div className="signature-copy">
                  <p className="eyebrow">{scent.category}</p>
                  <h3>{scent.name}</h3>
                  <div className="signature-notes">{scent.notes.map((note) => <span key={note}>{note}</span>)}</div>
                  <Link to={`/shop?scent=${scent.scent}`} className="signature-link">Discover the scent <ArrowRight size={14} /></Link>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </motion.section>

      <section className="collection-section section" id="collection">
        <motion.div
          className="container"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={staggerIn}
        >
          <motion.div className="section-heading" variants={riseIn}>
            <div><p className="eyebrow">THE HOUSE EDIT</p><h2>Find your <em>fragrance.</em></h2></div>
            <Link className="underlined-link" to="/shop">Explore the collection <ArrowRight size={14} /></Link>
          </motion.div>
          {loading && <Loader label="Discovering the collection" />}
          {error && <p className="inline-notice" role="alert">The live collection is temporarily unavailable: {error}</p>}
          {!loading && !error && displayProducts.length > 0 && (
            <div className="product-grid">
              {displayProducts.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}
            </div>
          )}
          {!loading && !error && displayProducts.length === 0 && (
            <div className="collection-empty">
              <KafilaCrest size="small" />
              <p>OUR FIRST TWO SIGNATURES</p>
              <h3>VILORA <span>·</span> VINCENT 50 ML</h3>
              <span>Explore the Signature Duo above while our live collection is being prepared.</span>
              <Link className="signature-link" to="/#signature-duo">Meet the duo <ArrowRight size={14} /></Link>
            </div>
          )}
        </motion.div>
      </section>

      <motion.section
        className="about-section section"
        id="about"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={staggerIn}
      >
        <div className="container about-layout">
          <motion.div className="about-image-wrap" variants={riseIn}>
            <img className="about-image" src="/images/vilora.png" alt="VILORA fragrance, the warm golden signature of Kafila" loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
            <div className="about-image-crest"><KafilaCrest to="/#about" size="small" /></div>
            <span className="about-image-caption">THE WARMTH OF A FIRST IMPRESSION</span>
          </motion.div>
          <motion.div className="about-copy" variants={riseIn}>
            <p className="eyebrow">A SCENT WITH A POINT OF VIEW</p>
            <h2>Made for the<br /><em>moments that stay.</em></h2>
            <p>Kafila Fragrance is an invitation to wear your mood with intention. We bring together expressive, memorable scents for the moments that become part of your story.</p>
            <div className="about-note-pair">
              <div><span className="about-note-icon about-note-warm"><Sparkles size={17} /></span><span><b>WARM &amp; GOLDEN</b><small>Amber · Woods · Soft spice</small></span></div>
              <div><span className="about-note-icon about-note-cool"><Droplets size={17} /></span><span><b>FRESH &amp; AQUATIC</b><small>Citrus · Ocean air · Clean musk</small></span></div>
            </div>
            <Link className="button button-outline" to="/shop">Explore your signature <ArrowRight size={15} /></Link>
          </motion.div>
        </div>
      </motion.section>

      {!admin && <section className="home-contact-strip">
        <div className="container home-contact-inner"><div><p className="eyebrow">A PERSONAL TOUCH, ALWAYS</p><h2>Need a little <em>guidance?</em></h2></div><Link className="button button-gold shimmer-button" to="/contact">Talk to Kafila <ArrowRight size={15} /></Link></div>
      </section>}
    </>
  );
}

const riseIn = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.2, 0.7, 0.25, 1] } },
};

const staggerIn = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

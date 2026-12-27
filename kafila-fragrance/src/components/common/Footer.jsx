import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import { brand } from "../../config/brand";
import KafilaCrest from "./KafilaCrest";

export default function Footer() {
  return (
    <motion.footer
      className="site-footer"
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.25, 1] }}
    >
      <div className="container footer-main">
        <div className="footer-brand">
          <KafilaCrest />
          <p>Two worlds of fragrance.<br />One unmistakable signature.</p>
        </div>
        <div><h3>Explore</h3><Link to="/shop">The collection</Link><Link to="/track-order">Track your order</Link><Link to="/account">Your account</Link></div>
        <div><h3>Speak with us</h3><a href={`mailto:${brand.email}`}>{brand.email}</a><a href={`tel:${brand.phone}`}>{brand.phone}</a><a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp us <ArrowUpRight size={12} /></a></div>
      </div>
      <div className="container footer-bottom"><span>© {new Date().getFullYear()} {brand.name}</span><Link to="/auth">Account access</Link><Link to="/admin/login">Admin</Link><span>Find a fragrance worth remembering.</span></div>
    </motion.footer>
  );
}
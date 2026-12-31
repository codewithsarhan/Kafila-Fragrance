import { Link } from "react-router-dom";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { brand } from "../../config/brand";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { normalizeWhatsAppNumber } from "../../lib/format";

export default function Footer() {
  const { settings } = useStoreSettings();
  const phone = settings.whatsappNumber || brand.phone;
  const wa = normalizeWhatsAppNumber(phone) || brand.whatsapp;

  return (
    <footer className="mt-20 border-t border-white/10 bg-[#0B0B0D]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <div className="flex items-center gap-3">
              <img
                src="/images/kafila-logo.jpg"
                alt="Kafila Fragrance"
                className="h-10 w-10 rounded-full border border-[#C8A24A]/50 object-cover"
              />
              <div>
                <p className="font-serif-luxury text-lg font-semibold text-[#F7F4EE]">
                  {settings.storeName || brand.name}
                </p>
                <p className="text-xs text-[#C8A24A]">{settings.tagline || brand.tagline}</p>
              </div>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#A8A29A]">
              Crafted luxury fragrances delivered across Pakistan with care and verified quality.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A24A]">Explore</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#A8A29A]">
              <li><Link to="/" className="transition hover:text-[#F7F4EE]">Home</Link></li>
              <li><Link to="/shop" className="transition hover:text-[#F7F4EE]">Shop Collection</Link></li>
              <li><Link to="/orders" className="transition hover:text-[#F7F4EE]">Track / My Orders</Link></li>
              <li><Link to="/account" className="transition hover:text-[#F7F4EE]">Customer Account</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A24A]">Contact</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#A8A29A]">
              <li>
                <a href={`mailto:${brand.email}`} className="inline-flex items-center gap-2 transition hover:text-[#F7F4EE]">
                  <Mail className="h-4 w-4 text-[#C8A24A]" /> {brand.email}
                </a>
              </li>
              <li>
                <a href={`tel:${phone}`} className="inline-flex items-center gap-2 transition hover:text-[#F7F4EE]">
                  <Phone className="h-4 w-4 text-[#C8A24A]" /> {phone}
                </a>
              </li>
              <li>
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 transition hover:text-[#28A9E0]">
                  <MessageCircle className="h-4 w-4 text-[#28A9E0]" /> WhatsApp Us
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#6B665F] sm:flex-row">
          <span>© {new Date().getFullYear()} {settings.storeName || brand.name}. All rights reserved.</span>
          <Link to="/admin/login" className="text-[#6B665F] transition hover:text-[#C8A24A]">
            Admin
          </Link>
        </div>
      </div>
    </footer>
  );
}

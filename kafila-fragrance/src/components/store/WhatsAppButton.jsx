import { MessageCircle } from "lucide-react";
import { brand } from "../../config/brand";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { normalizeWhatsAppNumber } from "../../lib/format";

export default function WhatsAppButton() {
  const { settings } = useStoreSettings();
  const wa = normalizeWhatsAppNumber(settings.whatsappNumber || brand.phone) || brand.whatsapp;
  return (
    <a
      href={`https://wa.me/${wa}?text=${encodeURIComponent("Assalam-o-Alaikum, I have a question about Kafila Fragrance.")}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}

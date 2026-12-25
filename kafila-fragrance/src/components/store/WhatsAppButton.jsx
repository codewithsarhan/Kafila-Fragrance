import { brand } from "../../config/brand";
import { MessageCircle } from "lucide-react";

export default function WhatsAppButton() {
  return (
    <a className="whatsapp-float" href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat with Kafila Fragrance on WhatsApp">
      <MessageCircle size={21} strokeWidth={1.7} aria-hidden="true" />
    </a>
  );
}
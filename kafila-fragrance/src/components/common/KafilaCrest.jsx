import { Link } from "react-router-dom";

export default function KafilaCrest({ to = "/", size = "default", className = "" }) {
  return (
    <Link className={`kafila-crest kafila-crest-${size} ${className}`} to={to} aria-label="Kafila Fragrance home">
      <span className="kafila-crest-frame">
        <img src="/images/kafila-logo.jpg" alt="Kafila Fragrance logo" />
      </span>
      <span className="kafila-crest-wordmark">
        <small>FRAGRANCE</small>
      </span>
    </Link>
  );
}

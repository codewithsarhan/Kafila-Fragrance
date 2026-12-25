import { useEffect, useRef, useState } from "react";
import { formatCompactNumber } from "../../lib/format";

export default function FitNumber({ value, exactValue = String(value ?? "0"), compact = false, className = "" }) {
  const ref = useRef(null);
  const [fontSize, setFontSize] = useState(null);
  const text = compact ? formatCompactNumber(value) : exactValue;

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const fit = () => {
      const max = node.clientWidth;
      if (!max) return;
      const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const minimum = rootFontSize * 0.72;
      let size = Math.max(rootFontSize * 0.95, Math.min(window.innerWidth * 0.016, rootFontSize * 1.6));
      node.style.whiteSpace = "nowrap";
      node.style.fontSize = `${size}px`;
      while (node.scrollWidth > max && size > minimum) {
        size = Math.max(minimum, size - 1);
        node.style.fontSize = `${size}px`;
      }
      node.style.whiteSpace = "";
      setFontSize(size);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    window.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [text]);

  return <strong ref={ref} className={`fit-number ${className}`} style={{ fontSize: fontSize ? `${fontSize}px` : "clamp(0.95rem, 1.6vw, 1.6rem)" }} title={exactValue}>{text}</strong>;
}

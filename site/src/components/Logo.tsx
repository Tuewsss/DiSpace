import type { CSSProperties } from "react";
// Smaller copies of the app's logos (src/assets), sized for how big they appear here.
import logoTerracota from "../assets/logo-terracota.png";
import logoCreme from "../assets/logo-creme.png";

interface LogoProps {
  /** Terracotta on light backgrounds, cream on the dark block (design guide, section 2). */
  tone?: "terracota" | "creme";
  /** Width in px; the height keeps the logo's proportion. */
  width: number;
  /** Empty when a visible "DiSpace" name sits right next to it. */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

const RATIO = 512 / 468; // height / width of the artwork

export function Logo({ tone = "terracota", width, alt = "", className, style }: LogoProps) {
  return (
    <img
      style={style}
      src={tone === "creme" ? logoCreme : logoTerracota}
      alt={alt}
      width={width}
      height={Math.round(width * RATIO)}
      className={`object-contain ${className ?? ""}`}
    />
  );
}

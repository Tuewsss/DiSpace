import type { CSSProperties } from "react";
// The same cat as the app (src/assets), as SVG so it stays sharp at any size.
import logo from "../assets/logo-natal.svg";
import logoCreme from "../assets/logo-natal-creme.svg";

interface LogoProps {
  /** "auto": brown in the light theme, cream in the dark one. "creme": always cream (dark block). */
  tone?: "auto" | "creme";
  /** Width in px; the artwork is square, so the height is the same. */
  width: number;
  /** Empty when a visible "DiSpace" name sits right next to it. */
  alt?: string;
  className?: string;
  style?: CSSProperties;
}

export function Logo({ tone = "auto", width, alt = "", className, style }: LogoProps) {
  const img = (src: string, extra: string, label: string) => (
    <img
      style={style}
      src={src}
      alt={label}
      width={width}
      height={width}
      className={`object-contain ${extra} ${className ?? ""}`}
    />
  );
  if (tone === "creme") return img(logoCreme, "", alt);
  // Both are in the page; CSS shows the one for the active theme (.so-tema-claro / .so-tema-escuro).
  return (
    <>
      {img(logo, "so-tema-claro", alt)}
      {img(logoCreme, "so-tema-escuro", alt)}
    </>
  );
}

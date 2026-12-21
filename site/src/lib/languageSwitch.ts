import { useEffect } from "react";

// Smooth language switch. Each language is its own page, so switching is a page load; to keep it
// from looking like a blink, the old page fades out, and the new one opens at the same scroll
// position with a short fade, without the entrance animations (styles in index.css).

const KEY = "dispace-troca-idioma";
const FADE_OUT_MS = 160;
/** How long the arriving page keeps the entrance animations off. */
const ARRIVAL_MS = 450;

/** Scroll position (0–1) handed over by the previous page, if this page came from a switch. */
let arrivalScroll: number | null = null;

// Runs on import, before React draws anything, so the entrance animations never start.
try {
  const saved = sessionStorage.getItem(KEY);
  if (saved !== null) {
    sessionStorage.removeItem(KEY);
    arrivalScroll = Math.min(1, Math.max(0, Number(saved) || 0));
    document.documentElement.classList.add("idioma-chegando");
  }
} catch {
  // sessionStorage blocked: a normal page load.
}

function scrollRatio(): number {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? window.scrollY / max : 0;
}

/** Fades the page out and opens `href` (the same page in the other language). */
export function switchLanguage(href: string) {
  try {
    sessionStorage.setItem(KEY, String(scrollRatio()));
  } catch {
    // Without sessionStorage the new page just opens at the top.
  }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.location.assign(href);
    return;
  }
  document.documentElement.classList.add("trocando-idioma");
  window.setTimeout(() => window.location.assign(href), FADE_OUT_MS);
}

/** Call once per page (Layout): restores the scroll position after a switch and undoes the fade. */
export function useLanguageArrival() {
  useEffect(() => {
    // Back button: the browser may restore the faded-out page from its cache.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) document.documentElement.classList.remove("trocando-idioma");
    };
    window.addEventListener("pageshow", onPageShow);

    let timer: number | undefined;
    if (arrivalScroll !== null) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: Math.round(arrivalScroll * max), behavior: "instant" });
      arrivalScroll = null;
      timer = window.setTimeout(() => {
        // Whatever is on screen (or above it) stays shown; only what is below enters on scroll.
        for (const item of document.querySelectorAll<HTMLElement>(".reveal-item")) {
          if (item.getBoundingClientRect().top < window.innerHeight) item.classList.add("is-revealed");
        }
        document.documentElement.classList.remove("idioma-chegando");
      }, ARRIVAL_MS);
    }
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.clearTimeout(timer);
    };
  }, []);
}

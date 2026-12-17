import { useEffect, useRef, type CSSProperties } from "react";

// Scroll entrance: an element with the `reveal-item` class (or a container of them) gets
// `is-revealed` when it enters the screen, once. The styles are in index.css.

let observer: IntersectionObserver | null = null;

function sharedObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries, obs) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        obs.unobserve(entry.target);
      }
    },
    // Starts a little before the element is fully on screen, so it is never caught half hidden.
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  return observer;
}

/** Ref for the element whose entry on screen reveals itself and the `reveal-item`s inside it. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      el.classList.add("is-revealed");
      return;
    }
    const obs = sharedObserver();
    obs.observe(el);
    return () => obs.unobserve(el);
  }, []);
  return ref;
}

/** Position of an item in its group: each one comes in a little after the previous. */
export function stagger(i: number): CSSProperties {
  return { "--i": i } as CSSProperties;
}

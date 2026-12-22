import { useRef, type CSSProperties } from "react";
import { useLangStore } from "../../i18n";
import "../dialogs/languageScene.css";

/** The whole text flips in about this long, however many letters it has. */
const TOTAL_MS = 900;
const MAX_STEP_MS = 22;

/**
 * A text whose letters flip in one by one after a language switch. Plain text until the
 * language changes while it is on screen, so nothing moves when it first appears.
 */
export function FlipText({ text }: { text: string }) {
  const lang = useLangStore((s) => s.lang);
  const mountedLang = useRef(lang);
  // Once switched, every later switch flips too (back to the first language included).
  const switched = useRef(false);
  if (lang !== mountedLang.current) switched.current = true;
  if (!switched.current) return <>{text}</>;

  const step = Math.min(MAX_STEP_MS, TOTAL_MS / Math.max(1, text.length));
  let k = 0;
  // Words stay whole, so a line never breaks in the middle of one; spaces between them can.
  const parts = text.split(/(\s+)/);
  return (
    <span key={lang} style={{ "--passo": `${step}ms` } as CSSProperties}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {parts.map((part, i) => {
          if (part === "") return null;
          if (/^\s+$/.test(part)) {
            k += part.length;
            return part;
          }
          return (
            <span key={i} className="palavra">
              {[...part].map((char, j) => (
                <span key={j} className="letra" style={{ "--k": k++ } as CSSProperties}>
                  {char}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </span>
  );
}

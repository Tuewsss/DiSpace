import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Play, RotateCcw } from "lucide-react";
import { tr } from "../lib/i18n";
import { stagger, useReveal } from "../lib/reveal";
import { Snow } from "./Snow";

const PHONE = window.matchMedia("(max-width: 639px)");

function onPhoneChange(update: () => void) {
  PHONE.addEventListener("change", update);
  return () => PHONE.removeEventListener("change", update);
}

/** Vídeo e capa no idioma da página. */
const SUFFIX = tr("", "-en");

/** No celular, a versão quadrada: o vídeo largo ficaria pequeno demais. */
const WIDE = {
  src: `/video/dispace-teaser${SUFFIX}.mp4`,
  poster: `/video/dispace-teaser${SUFFIX}-capa.webp`,
  shape: "aspect-video",
};
const SQUARE = {
  src: `/video/dispace-teaser-quadrado${SUFFIX}.mp4`,
  poster: `/video/dispace-teaser-quadrado${SUFFIX}-capa.webp`,
  shape: "aspect-square",
};

/**
 * Vídeo de 8 s sem a barra do navegador: o quadro inteiro é um botão que toca e pausa. O ícone só
 * aparece com o vídeo parado; no fim ele desce, para não cobrir o nome DiSpace do último quadro.
 */
function TeaserVideo({ src, poster, shape }: typeof WIDE) {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"stopped" | "playing" | "ended">("stopped");

  // Saiu da tela, pausa: ninguém fica ouvindo um vídeo que não está vendo.
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  function toggle() {
    const video = ref.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setState("stopped"));
    else video.pause();
  }

  const Icon = state === "ended" ? RotateCcw : Play;
  const label = {
    stopped: tr("Assistir ao teaser do DiSpace", "Watch the DiSpace teaser"),
    playing: tr("Pausar o teaser", "Pause the teaser"),
    ended: tr("Assistir ao teaser de novo", "Watch the teaser again"),
  }[state];

  return (
    <div data-neve className={`relative overflow-hidden rounded-[18px] sm:rounded-[24px] ${shape}`}>
      <video
        ref={ref}
        src={src}
        poster={poster}
        playsInline
        preload="none"
        onPlay={() => setState("playing")}
        onPause={(e) => setState(e.currentTarget.ended ? "ended" : "stopped")}
        onEnded={() => setState("ended")}
        className="block size-full object-cover"
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        className={`group absolute inset-0 flex cursor-pointer justify-center rounded-[inherit] focus-visible:rounded-[inherit] focus-visible:outline-botao-claro focus-visible:-outline-offset-4 ${state === "ended" ? "items-end pb-[4%]" : "items-center"}`}
      >
        {state !== "playing" && (
          <span
            className={`flex items-center justify-center rounded-full bg-botao-claro text-botao-claro-texto shadow-flutuante transition-transform duration-200 group-hover:scale-105 ${state === "ended" ? "size-12 sm:size-16" : "size-20 sm:size-28"}`}
          >
            <Icon
              aria-hidden="true"
              strokeWidth={2}
              className={state === "ended" ? "size-5 sm:size-7" : "ml-[6%] size-9 fill-current sm:size-12"}
            />
          </span>
        )}
      </button>
    </div>
  );
}

/** Faixa damasco logo depois do topo, diferente das vizinhas (papel e areia). O vídeo e a capa seguem o idioma da página. */
export function TeaserSection() {
  const ref = useReveal<HTMLDivElement>();
  const phone = useSyncExternalStore(onPhoneChange, () => PHONE.matches);
  const video = phone ? SQUARE : WIDE;

  return (
    <section aria-labelledby="teaser-titulo" className="relative isolate bg-damasco py-14 sm:py-24">
      <Snow />
      <div ref={ref} className="mx-auto flex max-w-[1200px] flex-col gap-7 px-5 sm:gap-10 sm:px-8">
        <div className="flex max-w-[640px] flex-col gap-3">
          <h2 id="teaser-titulo" className="reveal-item titulo-secao text-balance" style={stagger(0)}>
            {tr("O DiSpace em 8 segundos.", "DiSpace in 8 seconds.")}
          </h2>
          <p className="reveal-item m-0 text-base text-argila-media sm:text-lg" style={stagger(1)}>
            {tr("Um giro rápido pelo que o app faz. Tem som.", "A quick tour of what the app does. Sound on.")}
          </p>
        </div>
        <div className="reveal-item" data-reveal="zoom" style={stagger(2)}>
          <TeaserVideo key={video.src} {...video} />
        </div>
      </div>
    </section>
  );
}

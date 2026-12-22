import { useState, type CSSProperties } from "react";
import { useT, type Lang } from "../../i18n";
import { FlipText } from "../common/FlipText";
import "./languageScene.css";
import arara1 from "../../assets/idioma/rio/arara-1.webp";
import arara2 from "../../assets/idioma/rio/arara-2.webp";
import bondinho from "../../assets/idioma/rio/bondinho.webp";
import coqueiro from "../../assets/idioma/rio/coqueiro.webp";
import corcovado from "../../assets/idioma/rio/corcovado.webp";
import cristo from "../../assets/idioma/rio/cristo.webp";
import fundoRio from "../../assets/idioma/rio/fundo.webp";
import paoDeAcucar from "../../assets/idioma/rio/pao-de-acucar.webp";
import solRio from "../../assets/idioma/rio/sol.webp";
import bigBen from "../../assets/idioma/londres/big-ben.webp";
import fundoLondres from "../../assets/idioma/londres/fundo.webp";
import londonEye from "../../assets/idioma/londres/london-eye-roda.webp";
import onibus from "../../assets/idioma/londres/onibus.webp";
import parlamento from "../../assets/idioma/londres/parlamento.webp";
import pombo1 from "../../assets/idioma/londres/pombo-1.webp";
import pombo2 from "../../assets/idioma/londres/pombo-2.webp";
import solLondres from "../../assets/idioma/londres/sol.webp";
import towerBridge from "../../assets/idioma/londres/tower-bridge.webp";

/** CSS custom properties of a layer (delay, flight heights, scale). */
const vars = (values: Record<string, string | number>) => values as CSSProperties;

/**
 * The country of the language on screen, drawn in a short animation: Rio de Janeiro for
 * Portuguese, London for English. Plays when it appears, on each switch and on "Ver de novo".
 */
export function LanguageScene({ lang }: { lang: Lang }) {
  const t = useT();
  const [plays, setPlays] = useState(0);
  return (
    <div className="cena-idioma">
      {/* A new key remounts the scene, which starts its animations over. */}
      <div key={`${lang}-${plays}`} className="quadro" aria-hidden>
        {lang === "pt" ? <Rio /> : <London />}
      </div>
      <span className="legenda">
        <FlipText text={t.settings.language.scene[lang]} />
      </span>
      <button type="button" className="btn de-novo" onClick={() => setPlays((n) => n + 1)}>
        <FlipText text={t.settings.language.replay} />
      </button>
    </div>
  );
}

/** A bird crossing the sky, flapping between its two poses. */
function Bird({ poses, style }: { poses: [string, string]; style: CSSProperties }) {
  return (
    <div className="voo" style={style}>
      <img className="pose-1" src={poses[0]} alt="" />
      <img className="pose-2" src={poses[1]} alt="" />
    </div>
  );
}

const MACAW: [string, string] = [arara1, arara2];
const PIGEON: [string, string] = [pombo1, pombo2];
/** Where the second pigeon pose sits so its beak meets the first one's. */
const PIGEON_POSE2 = "4.6% 12.9%";

/** Corcovado and Christ the Redeemer, Sugarloaf and its cable car, macaws. */
function Rio() {
  return (
    <div className="palco">
      <img className="camada-fundo aparece" src={fundoRio} alt="" style={vars({ "--d": "0ms" })} />
      <img className="camada-sol sol" src={solRio} alt="" style={vars({ "--d": "0ms" })} />
      <div className="morro-corcovado ergue" style={vars({ "--d": "120ms" })}>
        <img className="camada-morro" src={corcovado} alt="" />
        <img className="camada-cristo brota" src={cristo} alt="" style={vars({ "--d": "820ms" })} />
      </div>
      <svg className="cabo aparece" viewBox="0 0 516 170" style={vars({ "--d": "950ms" })}>
        <line x1="467" y1="114" x2="397" y2="61" stroke="var(--argila-escura)" strokeWidth="1" />
      </svg>
      <div className="morro-pao ergue" style={vars({ "--d": "300ms" })}>
        <img src={paoDeAcucar} alt="" />
      </div>
      <div className="camada-bondinho">
        <img src={bondinho} alt="" />
      </div>
      <img className="camada-coqueiro ergue" src={coqueiro} alt="" style={vars({ "--d": "480ms" })} />
      <Bird poses={MACAW} style={vars({ "--d": "400ms", "--y0": "10px", "--y1": "0px", "--e": 1 })} />
      <Bird poses={MACAW} style={vars({ "--d": "750ms", "--y0": "34px", "--y1": "24px", "--e": 0.8 })} />
      <Bird poses={MACAW} style={vars({ "--d": "1050ms", "--y0": "0px", "--y1": "-6px", "--e": 0.65 })} />
    </div>
  );
}

/** The London Eye, Westminster and Big Ben, Tower Bridge over the Thames, a bus and pigeons. */
function London() {
  const pigeon = (d: string, y0: string, y1: string, e: number) =>
    vars({ "--d": d, "--y0": y0, "--y1": y1, "--e": e, "--pose2": PIGEON_POSE2 });
  return (
    <div className="palco">
      <img className="londres-fundo aparece" src={fundoLondres} alt="" style={vars({ "--d": "0ms" })} />
      <img className="londres-sol sol" src={solLondres} alt="" style={vars({ "--d": "0ms" })} />
      <img className="london-eye" src={londonEye} alt="" style={vars({ "--d": "150ms" })} />
      <img className="parlamento ergue" src={parlamento} alt="" style={vars({ "--d": "300ms" })} />
      <img className="big-ben ergue" src={bigBen} alt="" style={vars({ "--d": "450ms" })} />
      <img className="tower-bridge ergue" src={towerBridge} alt="" style={vars({ "--d": "600ms" })} />
      <div className="rua aparece" style={vars({ "--d": "50ms" })} />
      <img className="onibus" src={onibus} alt="" />
      <Bird poses={PIGEON} style={pigeon("500ms", "6px", "-2px", 0.85)} />
      <Bird poses={PIGEON} style={pigeon("900ms", "28px", "18px", 0.65)} />
    </div>
  );
}

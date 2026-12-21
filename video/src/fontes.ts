// As mesmas fontes do app, pelos pacotes @fontsource. O render espera as três carregarem.
import "@fontsource/bricolage-grotesque/800.css";
import "@fontsource/instrument-sans/600.css";
import "@fontsource/jetbrains-mono/500.css";
import { cancelRender, continueRender, delayRender } from "remotion";

const AMOSTRA = "DiSpace ÁÉÍÓÚáéíóúâêôãõç 0123456789,.%·:+";
const FONTES = [
  '800 100px "Bricolage Grotesque"',
  '600 100px "Instrument Sans"',
  '500 100px "JetBrains Mono"',
];

const espera = delayRender("Carregando as fontes");
Promise.all(FONTES.map((fonte) => document.fonts.load(fonte, AMOSTRA)))
  .then(() => continueRender(espera))
  .catch((erro: unknown) => cancelRender(erro));

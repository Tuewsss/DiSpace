// `npm run sons`: gera os efeitos sonoros do teaser em public/audio/ (WAV, 44,1 kHz, estéreo).
// Tudo é sintetizado aqui, sem arquivo de terceiros. Para mudar um som, ajuste a função dele e rode de novo.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const TAXA = 44100;
const PASTA = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "audio");

/** Gerador pseudoaleatório com semente: o mesmo ruído a cada execução. */
function ruido(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/** Grava `amostra(t, i)` (de -1 a 1) por `duracao` segundos num WAV estéreo de 16 bits. */
function gravar(nome, duracao, amostra) {
  const n = Math.round(TAXA * duracao);
  const dados = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const t = i / TAXA;
    const ataque = Math.min(1, t / 0.002); // 2 ms de entrada, para não estalar
    const saida = Math.min(1, (duracao - t) / 0.004); // 4 ms de saída
    const v = Math.max(-1, Math.min(1, amostra(t, i) * ataque * saida));
    const inteiro = Math.round(v * 32767);
    dados.writeInt16LE(inteiro, i * 4);
    dados.writeInt16LE(inteiro, i * 4 + 2);
  }
  const cab = Buffer.alloc(44);
  cab.write("RIFF", 0);
  cab.writeUInt32LE(36 + dados.length, 4);
  cab.write("WAVE", 8);
  cab.write("fmt ", 12);
  cab.writeUInt32LE(16, 16);
  cab.writeUInt16LE(1, 20);
  cab.writeUInt16LE(2, 22);
  cab.writeUInt32LE(TAXA, 24);
  cab.writeUInt32LE(TAXA * 4, 28);
  cab.writeUInt16LE(4, 32);
  cab.writeUInt16LE(16, 34);
  cab.write("data", 36);
  cab.writeUInt32LE(dados.length, 40);
  writeFileSync(join(PASTA, nome), Buffer.concat([cab, dados]));
  console.log(`${nome}: ${duracao.toFixed(2).replace(".", ",")} s`);
}

const seno = (f, t) => Math.sin(2 * Math.PI * f * t);

mkdirSync(PASTA, { recursive: true });

// Tique de corte, do agudo (cortes rápidos) ao grave (cortes lentos): a roleta freando.
[1700, 1400, 1150, 950].forEach((f, i) => {
  gravar(`corte-${i + 1}.wav`, 0.12, (t) => 0.55 * seno(f, t) * Math.exp(-55 * t) + 0.25 * seno(f * 2.07, t) * Math.exp(-90 * t));
});

// Subida: varredura de frequência e ruído que crescem até o encerramento.
{
  const duracao = 5.5;
  const r = ruido(7);
  let filtrado = 0;
  let fase = 0;
  gravar("subida.wav", duracao, (t) => {
    const p = t / duracao;
    const f = 160 * Math.pow(900 / 160, p);
    fase += (2 * Math.PI * f) / TAXA;
    const corte = 0.02 + 0.25 * p * p; // o filtro abre aos poucos
    filtrado += corte * (r() - filtrado);
    const volume = Math.pow(p, 2.2);
    return volume * (0.35 * Math.sin(fase) + 0.12 * Math.sin(fase * 2.01) + 0.9 * filtrado);
  });
}

// Plim: sino curto quando a barra do DiSpace chega a 100%.
gravar("plim.wav", 0.9, (t) =>
  (0.4 * seno(1318.5, t) + 0.25 * seno(1975.5, t) + 0.08 * seno(1318.5 * 2.76, t) * Math.exp(-14 * t)) *
  Math.exp(-6 * t),
);

// Tum: batida grave no começo do encerramento.
{
  const r = ruido(3);
  let fase = 0;
  gravar("tum.wav", 0.8, (t) => {
    const f = 45 + 65 * Math.exp(-9 * t);
    fase += (2 * Math.PI * f) / TAXA;
    return 0.95 * Math.sin(fase) * Math.exp(-6 * t) + 0.25 * r() * Math.exp(-400 * t);
  });
}

// Tecla: clique curto a cada letra de "DiSpace".
{
  const r = ruido(11);
  gravar("tecla.wav", 0.06, (t) => 0.5 * r() * Math.exp(-260 * t) + 0.3 * seno(2300, t) * Math.exp(-180 * t));
}

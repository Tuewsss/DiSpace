# Áudio do teaser

Esta pasta não vai para o Git (só este LEIA-ME). Tudo aqui é opcional: o que faltar, o vídeo
renderiza sem.

## Efeitos (gerados)

`npm run sons` sintetiza os efeitos e grava aqui: `corte-1.wav` a `corte-4.wav` (tique de cada
corte, do agudo ao grave), `subida.wav`, `plim.wav`, `tum.wav` e `tecla.wav`. Não há arquivo de
terceiros. Quando e com que volume cada um toca está em `src/sons.ts`; o som em si, em
`scripts/gerar-sons.mjs`.

## Trilha (sua)

Coloque a música em `trilha.mp3`. Ela toca o vídeo inteiro e o volume cai nos últimos 10 frames.
Use uma faixa cuja licença permita usar em vídeo. Para alinhá-la num editor, `npm run tempos`
lista o segundo de cada corte.

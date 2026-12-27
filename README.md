<p align="center">
  <img src=".github/assets/dispace-teaser.gif" alt="DiSpace, analisador de disco para Windows" width="640">
</p>

<p align="center">
  <a href="https://dispace.pages.dev"><b>Site e download</b></a> ·
  <a href="https://dispace.pages.dev/docs/">Documentação</a> ·
  <a href="https://github.com/Tuewsss/DiSpace/releases">Versões</a> ·
  <a href="LICENSE">Licença MIT</a>
</p>

O DiSpace mostra o que ocupa o seu disco e ajuda a liberar espaço com segurança. Ele não
mostra só o tamanho das pastas: reconhece jogos, programas, partes do Windows e caches, e diz
o que dá para apagar. Feito com Tauri 2, Rust e React.

## O que ele faz

- **Mapa do disco (treemap)** com cores por tipo de arquivo, navegação por pastas, voltar e
  avançar (teclado e botões laterais do mouse).
- **Resumo** ao fim de cada análise: quanto ocupam os jogos, os apps, o Windows, os seus
  arquivos e o resto, e quanto dá para liberar agora.
- **Reconhece o que está no disco**: jogos da Steam, Epic, GOG, Ubisoft, EA, Riot, Battle.net
  e Xbox, launchers, Roblox, programas instalados, partes do Windows e caches conhecidos, com
  o nome real e o ícone do próprio programa.
- **Limpar**: caches que os programas recriam sozinhos, separados entre seguros e "com
  cuidado". O conteúdo vai para a Lixeira e as pastas ficam no lugar.
- **Arquivos**: os maiores arquivos (com o filtro "grandes e velhos"), o espaço por tipo e a
  busca por **duplicados** (só quando você pede, e pode ser cancelada).
- **Busca por nome** em toda a análise (Ctrl+F).
- **O que cresceu** desde a última limpeza, comparando com um retrato pequeno guardado no PC.
- **Desinstalar** jogos e programas reconhecidos pelo desinstalador oficial.
- **Três idiomas**: português, inglês e espanhol, com troca na hora, sem reiniciar.
- Tema claro e escuro, atalhos de teclado para tudo (`?` mostra a lista) e atualização
  automática com confirmação.

### Segurança

- Nada é apagado de vez: os itens só vão para a Lixeira, sempre com confirmação.
- Antes de mover algo, o DiSpace diz se é seguro, se pede cuidado ou se é melhor não mexer.
  Partes do Windows ficam protegidas.
- A varredura nunca entra em junctions ou links simbólicos, então não há loops.
- Hardlinks contam uma vez só (a pasta do Windows tem muitos).

### Privacidade

Tudo roda no seu computador. O app só acessa a internet para procurar atualizações no GitHub
(dá para desligar em Configurações › Atualizações) e não envia nenhum dado. O retrato usado
em "O que cresceu" fica em `%LOCALAPPDATA%` e pode ser desligado ou apagado em
Configurações › Histórico. Detalhes na [política de privacidade](https://dispace.pages.dev/privacidade/).

## Instalação

Baixe o instalador (`DiSpace_x.y.z_x64-setup.exe`) em https://dispace.pages.dev ou na
[página de versões](https://github.com/Tuewsss/DiSpace/releases). Não precisa de administrador.
O instalador ainda não é assinado, então o Windows SmartScreen pode avisar: clique em
"Mais informações" › "Executar assim mesmo". Passo a passo na [documentação](https://dispace.pages.dev/docs/).

Requisitos: Windows 10 ou 11 (64 bits). Se faltar o WebView2, o instalador baixa sozinho.

## Desempenho

Medido na v0.4.0 (build de release), varrendo o `C:\` inteiro de um SSD NVMe, sem
administrador, com o cache do Windows já quente:

| Medida | Resultado |
|---|---|
| Itens lidos | 1,12 milhão de arquivos e 223 mil pastas (442 GiB) |
| Tempo da varredura | 4,7 a 5,5 s |
| Reconhecer jogos, apps e caches | 26 a 29 ms (93 itens) |
| Memória no pico da varredura | 189 a 195 MiB |
| Memória depois (só a árvore) | cerca de 106 MiB |
| Hardlinks contados uma vez só | 63 mil nomes extras, 18,8 GiB que não somam em dobro |

Logo depois de ligar o computador, com nada na memória, a primeira varredura demora mais:
ela depende quase só da velocidade de leitura do disco.

Para medir no seu PC, rode o teste `scan_system_drive` (veja [Testes e checagens](#testes-e-checagens)).

## Desenvolvimento

### Requisitos

- Node.js 20+
- Rust (stable): `winget install Rustlang.Rustup`
- Visual Studio Build Tools com o workload de C++ (MSVC + Windows SDK)
- WebView2 (já vem no Windows 11)

### Rodando

```sh
npm install
npm run tauri dev
```

### Testes e checagens

```sh
# Rust: testes, lint e formatação
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings
cargo fmt --check

# Front-end: checagem de tipos e build
cd ..
npm run build
```

Além dos testes normais, há testes manuais (ignorados por padrão) que rodam no disco do
sistema inteiro e mostram tempo e memória:

```sh
cd src-tauri
cargo test --release -- --ignored --nocapture scan_system_drive          # varredura completa
cargo test --release -- --ignored --nocapture search_system_drive        # busca por nome
cargo test --release -- --ignored --nocapture snapshot_of_system_drive   # retrato de "O que cresceu"
cargo test --release -- --ignored --nocapture duplicates_of_system_drive # busca por duplicados
```

### Gerando o instalador

```sh
npm run tauri build
```

O instalador sai em `src-tauri/target/release/bundle/nsis/`. O build assina os arquivos de
atualização, então precisa das variáveis `TAURI_SIGNING_PRIVATE_KEY` e
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

### Lançando uma versão

1. `npm run version:bump -- X.Y.Z` (muda a versão no `package.json`, `package-lock.json`,
   `tauri.conf.json`, `Cargo.toml` e `Cargo.lock`).
2. Escreva as notas em `.github/release-notes/vX.Y.Z.md`.
3. Faça o commit, crie a tag `vX.Y.Z` e envie. O GitHub Actions gera o instalador, a
   assinatura e o `latest.json` e cria a release como rascunho para revisão.

### Estrutura

```
src/                    interface (React + TypeScript)
  components/
    app/                barra do topo e aviso de atualização
    home/               tela inicial, escolha do disco e progresso
    browser/            tela do resultado: caminho, treemap, menu, busca
    tabs/               abas do painel: Resumo, Pastas, Arquivos, Jogos e apps, Limpar
    dialogs/            confirmações, configurações e atalhos
    common/             peças reutilizadas (cartões, ícones, selos)
  lib/                  comandos do backend (api.ts), formatação, cores, teclado
  store/                estado (zustand): análise, tema, atualizações
  styles/tokens.css     cores e fontes, compartilhadas com o site
src-tauri/              backend (Rust)
  src/
    scanner/            varredura paralela e montagem da árvore
    tree.rs             a árvore da análise e as consultas da interface
    recognize/          reconhecimento de jogos, apps, Windows e caches
    summary.rs          aba Resumo
    reports.rs          maiores arquivos e espaço por tipo
    duplicates.rs       busca por duplicados
    search.rs           busca por nome
    snapshot.rs         retrato para "O que cresceu"
    tree_edit.rs        lixeira e re-escaneamento sem refazer tudo
    platform/           chamadas do Windows (discos, listagem de pastas, Defender)
    commands.rs         comandos chamados pela interface
  installer/            visual e ganchos do instalador NSIS
site/                   site https://dispace.pages.dev (Vite + React, Cloudflare Pages)
video/                  teaser em Remotion (npm run studio / render / gif, dentro da pasta)
scripts/                bump-version.mjs
.github/                workflow de release, notas de cada versão e o GIF do README
```

## Licença

[MIT](LICENSE) © 2026 Mateus Monteiro Mendes

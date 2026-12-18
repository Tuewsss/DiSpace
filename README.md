# DiSpace

Analisador de espaço em disco para Windows, feito com Tauri 2, Rust e React.

**Site e download:** https://dispace.pages.dev · [Versões no GitHub](https://github.com/Tuewsss/DiSpace/releases)

- Varredura paralela em Rust, com progresso real e fase de finalização visível.
- Nunca entra em junctions/symlinks, então não há loops nem "entrar na mesma pasta".
- A árvore inteira fica no Rust; a interface só pede o que vai mostrar.
- Nada é apagado de vez: os itens só vão para a Lixeira, sempre com confirmação.

## Instalação

Baixe o instalador (`DiSpace_x.y.z_x64-setup.exe`) em https://dispace.pages.dev ou na
[página de versões](https://github.com/Tuewsss/DiSpace/releases). Não precisa de administrador.
O instalador ainda não é assinado, então o Windows SmartScreen pode avisar: clique em
"Mais informações" › "Executar assim mesmo". Passo a passo na [documentação](https://dispace.pages.dev/docs/).

Requisitos: Windows 10 ou 11 (64 bits). Se faltar o WebView2, o instalador baixa sozinho.

## Desempenho

Medido no build de release (v0.1.0), varrendo o `C:\` inteiro de um SSD NVMe, sem administrador:

| Disco | Arquivos | Pastas | Primeira varredura | Varredura seguinte (cache quente) |
|---|---|---|---|---|
| `C:\`, 436 GiB usados | 1,53 milhão | 344 mil | 82,6 s | 7,7 s |

A primeira varredura depende quase só da leitura do disco; a seguinte aproveita o cache do Windows.

Memória (mesmo `C:\`, 1,9 milhão de itens, medida pelo teste abaixo):

| Versão | Pico durante a varredura | Depois da varredura (só a árvore) |
|---|---|---|
| 0.2.0 | 330 MiB | 277 MiB |
| árvore compacta (nomes num bloco só, 40 bytes por item) | 263 MiB | 144 MiB |

Para medir no seu PC (o teste mostra tempo e memória):

```sh
cd src-tauri
cargo test --release -- --ignored --nocapture scan_system_drive
```

## Desenvolvimento

### Requisitos

- Node.js 20+
- Rust (stable) — `winget install Rustlang.Rustup`
- Visual Studio Build Tools com o workload de C++ (MSVC + Windows SDK)
- WebView2 (já vem no Windows 11)

### Rodando

```sh
npm install
npm run tauri dev
```

### Gerando o instalador

```sh
npm run tauri build
```

O instalador sai em `src-tauri/target/release/bundle/nsis/`.

### Testes

```sh
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings
```

## Licença

[MIT](LICENSE) © 2026 Mateus Monteiro Mendes

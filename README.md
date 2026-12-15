# DiSpace

Analisador de espaço em disco para Windows, feito com Tauri 2, Rust e React.

- Varredura paralela em Rust, com progresso real e fase de finalização visível.
- Nunca entra em junctions/symlinks, então não há loops nem "entrar na mesma pasta".
- A árvore inteira fica no Rust; a interface só pede o que vai mostrar.

## Requisitos

- Node.js 20+
- Rust (stable) — `winget install Rustlang.Rustup`
- Visual Studio Build Tools com o workload de C++ (MSVC + Windows SDK)
- WebView2 (já vem no Windows 11)

## Rodando

```sh
npm install
npm run tauri dev
```

## Testes

```sh
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings
```

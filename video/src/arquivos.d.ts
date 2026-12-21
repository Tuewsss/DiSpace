// Tipos dos arquivos que o bundler do Remotion importa.

declare module "*.css?raw" {
  const texto: string;
  export default texto;
}

declare module "*.svg" {
  const url: string;
  export default url;
}

declare module "*.css";

import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);

// Permite `import texto from "arquivo.css?raw"`: o tema.ts lê os tokens do app como texto,
// para ter as cores do tema claro e do escuro ao mesmo tempo (fonte única: src/styles/tokens.css).
Config.overrideWebpackConfig((config) => {
  const regras = (config.module?.rules ?? []).map((regra) => {
    if (regra && typeof regra === "object" && regra.test instanceof RegExp && regra.test.test("a.css")) {
      return { ...regra, resourceQuery: { not: [/raw/] } };
    }
    return regra;
  });
  return {
    ...config,
    module: {
      ...config.module,
      rules: [...regras, { resourceQuery: /raw/, type: "asset/source" }],
    },
  };
});

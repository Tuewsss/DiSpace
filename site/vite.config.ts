import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const page = (path: string) => resolve(import.meta.dirname, path);

// Static multi-page site: each page is its own HTML file, so it is indexed and loads
// without a client-side router. The site shares tokens with the app (../src), so Vite
// may read one level up.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "/",
  server: {
    port: 5180,
    fs: { allow: [".."] },
  },
  build: {
    rolldownOptions: {
      input: {
        home: page("index.html"),
        docs: page("docs/index.html"),
        versions: page("versoes/index.html"),
        privacy: page("privacidade/index.html"),
        homeEn: page("en/index.html"),
        privacyEn: page("en/privacy/index.html"),
        notFound: page("404.html"),
      },
    },
  },
});

import React from "react";
import ReactDOM from "react-dom/client";
import { getCurrentWindow } from "@tauri-apps/api/window";
import App from "./App";
import "./index.css";
import "./store/themeStore"; // sets the theme before the first render

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// The window starts hidden (tauri.conf.json): show it once the first screen is painted
// with its fonts, so it does not appear blank and fill in piece by piece.
async function showWindow() {
  // No requestAnimationFrame here: a hidden WebView may not run frames.
  await new Promise<void>((resolve) => setTimeout(resolve, 0)); // let React commit
  void document.body.offsetHeight; // force layout so the fonts in use start loading
  await document.fonts.ready;
  await getCurrentWindow().show();
}
void showWindow().catch(() => undefined);

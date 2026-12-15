import React, { type ReactNode } from "react";
import ReactDOM from "react-dom/client";
import "./index.css";

/** Renders one page of the site into its HTML file's #root. */
export function mount(page: ReactNode) {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<React.StrictMode>{page}</React.StrictMode>);
}

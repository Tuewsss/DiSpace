/** Every link the site uses, in one place. */

export const REPO_URL = "https://github.com/Tuewsss/DiSpace";
export const ISSUES_URL = `${REPO_URL}/issues`;
export const NEW_ISSUE_URL = `${REPO_URL}/issues/new`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
/** GitHub's own page of the latest release: the fallback for every download button. */
export const GITHUB_LATEST_URL = `${REPO_URL}/releases/latest`;
export const GITHUB_RELEASES_URL = `${REPO_URL}/releases`;

export const API_BASE = "https://api.github.com/repos/Tuewsss/DiSpace";

/** Pages of this site. */
export const PAGES = {
  home: "/",
  features: "/#recursos",
  faq: "/#perguntas",
  download: "/#baixar",
  docs: "/docs/",
  versions: "/versoes/",
  privacy: "/privacidade/",
} as const;

export type PageKey = "home" | "docs" | "versions" | "privacy" | "notFound";

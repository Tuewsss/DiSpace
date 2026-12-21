/** Every link the site uses, in one place. */

import { LANG } from "./i18n";

export const REPO_URL = "https://github.com/Tuewsss/DiSpace";
export const ISSUES_URL = `${REPO_URL}/issues`;
export const NEW_ISSUE_URL = `${REPO_URL}/issues/new`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
/** GitHub's own page of the latest release: the fallback for every download button. */
export const GITHUB_LATEST_URL = `${REPO_URL}/releases/latest`;
export const GITHUB_RELEASES_URL = `${REPO_URL}/releases`;

export const API_BASE = "https://api.github.com/repos/Tuewsss/DiSpace";

/** Home and privacy exist in both languages; the docs and versions pages only in Portuguese. */
const HOME = LANG === "en" ? "/en/" : "/";

/** Pages of this site, for the current page's language. */
export const PAGES = {
  home: HOME,
  features: `${HOME}#recursos`,
  faq: `${HOME}#perguntas`,
  download: `${HOME}#baixar`,
  docs: "/docs/",
  versions: "/versoes/",
  privacy: LANG === "en" ? "/en/privacy/" : "/privacidade/",
} as const;

export type PageKey = "home" | "docs" | "versions" | "privacy" | "notFound";

/** The same page in the other language (pages without a translation fall back to its home). */
export function otherLanguageUrl(page: PageKey): string {
  if (LANG === "en") return page === "privacy" ? "/privacidade/" : "/";
  return page === "privacy" ? "/en/privacy/" : "/en/";
}

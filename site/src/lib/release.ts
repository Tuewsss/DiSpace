import { useEffect, useState } from "react";
import { LOCALE } from "./i18n";
import { API_BASE } from "./links";

export interface Installer {
  name: string;
  url: string;
  /** Bytes. */
  size: number;
}

export interface Release {
  /** Tag without the leading "v", e.g. "0.1.0". */
  version: string;
  /** Release title on GitHub (often the same as the tag). */
  name: string;
  /** ISO date of publication. */
  publishedAt: string;
  /** Release notes, as written on GitHub (Markdown). */
  notes: string;
  /** Page of this release on GitHub. */
  pageUrl: string;
  prerelease: boolean;
  /** Preferred Windows installer, if the release has one. */
  installer: Installer | null;
  /** Every downloadable file of the release. */
  assets: Installer[];
}

interface ApiAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface ApiRelease {
  tag_name: string;
  name: string | null;
  published_at: string | null;
  body: string | null;
  html_url: string;
  prerelease: boolean;
  draft: boolean;
  assets: ApiAsset[];
}

function isApiRelease(value: unknown): value is ApiRelease {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return typeof r.tag_name === "string" && typeof r.html_url === "string" && Array.isArray(r.assets);
}

const toInstaller = (a: ApiAsset): Installer => ({ name: a.name, url: a.browser_download_url, size: a.size });

/** NSIS setup first (what most people expect), then any .exe, then the .msi. */
function pickInstaller(assets: ApiAsset[]): Installer | null {
  const byName = (test: (name: string) => boolean) => assets.find((a) => test(a.name.toLowerCase()));
  const asset =
    byName((n) => n.endsWith("-setup.exe") || n.endsWith("_setup.exe")) ??
    byName((n) => n.endsWith(".exe")) ??
    byName((n) => n.endsWith(".msi"));
  return asset ? toInstaller(asset) : null;
}

function toRelease(r: ApiRelease): Release {
  const version = r.tag_name.replace(/^v/i, "");
  return {
    version,
    name: r.name?.trim() || version,
    publishedAt: r.published_at ?? "",
    notes: r.body?.trim() ?? "",
    pageUrl: r.html_url,
    prerelease: r.prerelease,
    installer: pickInstaller(r.assets),
    // GitHub's automatic source archives are not in `assets`, so this is only what was uploaded.
    assets: r.assets.map(toInstaller),
  };
}

// One request per path and page view: several components ask for the latest release, and
// GitHub allows only 60 anonymous requests per hour per visitor.
const requests = new Map<string, Promise<unknown>>();

function getJson(path: string): Promise<unknown> {
  let request = requests.get(path);
  if (!request) {
    request = fetch(`${API_BASE}${path}`, { headers: { Accept: "application/vnd.github+json" } }).then((res) => {
      if (res.status === 404) return null; // no release published yet
      if (!res.ok) throw new Error(`GitHub respondeu ${res.status}`);
      return res.json() as Promise<unknown>;
    });
    requests.set(path, request);
  }
  return request;
}

export type LoadState<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "error" };

/** `parse` must be a module-level function (it is not a dependency of the effect). */
function useGitHub<T>(path: string, parse: (data: unknown) => T): LoadState<T> {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    getJson(path)
      .then((data) => alive && setState({ status: "ready", data: parse(data) }))
      .catch((err: unknown) => {
        console.warn("DiSpace: não deu para consultar o GitHub", err);
        if (alive) setState({ status: "error" });
      });
    return () => {
      alive = false;
    };
  }, [path, parse]);
  return state;
}

const parseLatest = (data: unknown): Release | null => (isApiRelease(data) ? toRelease(data) : null);
const parseList = (data: unknown): Release[] =>
  Array.isArray(data) ? data.filter(isApiRelease).filter((r) => !r.draft).map(toRelease) : [];

/** Latest stable release (GitHub skips drafts and pre-releases here); `null` data = none yet. */
export function useLatestRelease(): LoadState<Release | null> {
  return useGitHub("/releases/latest", parseLatest);
}

/** Every published release, newest first. */
export function useReleases(): LoadState<Release[]> {
  return useGitHub("/releases?per_page=30", parseList);
}

/** Latest release that has a Windows installer, or null (loading, none, or API error). */
export function useLatestInstaller(): Release | null {
  const latest = useLatestRelease();
  return latest.status === "ready" && latest.data?.installer ? latest.data : null;
}

/** "4,8 MB" (pt-BR) or "4.8 MB" (en). */
export function formatSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return `${mb.toLocaleString(LOCALE, { maximumFractionDigits: 1 })} MB`;
}

/** "15 de dezembro de 2026" or "December 15, 2026". */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" });
}

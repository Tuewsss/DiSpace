import { Download, TriangleAlert, X } from "lucide-react";
import { useT } from "../../i18n";
import { formatBytes } from "../../lib/format";
import { useUpdateStore } from "../../store/updateStore";

/** "New version available" notice, under the top bar; the update is only installed when the user asks. */
export function UpdateBanner() {
  const visible = useUpdateStore(
    (s) =>
      s.status.kind === "installing" ||
      (!s.bannerDismissed && (s.status.kind === "available" || (s.status.kind === "error" && s.status.during === "install"))),
  );
  if (!visible) return null;
  return (
    <div className="shrink-0 px-5 pt-3">
      <UpdateBannerContent />
    </div>
  );
}

function UpdateBannerContent() {
  const t = useT();
  const status = useUpdateStore((s) => s.status);
  const dismissed = useUpdateStore((s) => s.bannerDismissed);
  const installUpdate = useUpdateStore((s) => s.installUpdate);
  const dismissBanner = useUpdateStore((s) => s.dismissBanner);

  const installFailed = status.kind === "error" && status.during === "install";
  if (status.kind === "installing") {
    const downloadDone = status.total !== null && status.total > 0 && status.downloaded >= status.total;
    const progress =
      status.total !== null && status.total > 0
        ? `${Math.min(100, Math.round((status.downloaded / status.total) * 100))}%`
        : formatBytes(status.downloaded);
    // The installer runs in quiet mode (no window): warn that the app disappears for a few seconds.
    return (
      <div role="status" className="flex items-center gap-3 rounded-xl border border-areia-borda bg-papel-claro px-3.5 py-2 text-sm text-argila">
        <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-destaque motion-safe:animate-pulse" />
        <span className="min-w-0 flex-1 truncate">
          {downloadDone ? t.update.installing(status.version) : t.update.downloading(status.version, progress)}
        </span>
      </div>
    );
  }
  if (dismissed || (status.kind !== "available" && !installFailed)) return null; // UpdateBanner already checks this

  return (
    <div
      role="status"
      className={`flex items-center gap-3 rounded-xl border px-3.5 py-2 text-sm ${
        installFailed ? "border-aviso-borda bg-selo-fundo text-selo-texto" : "border-areia-borda bg-papel-claro text-argila"
      }`}
    >
      {installFailed ? (
        <TriangleAlert size={16} strokeWidth={2} aria-hidden className="shrink-0" />
      ) : (
        <Download size={16} strokeWidth={2} aria-hidden className="shrink-0 text-destaque" />
      )}
      <span className="min-w-0 flex-1">
        {status.kind === "available" ? (
          <>
            <strong className="font-semibold">{t.update.available(status.version)}</strong> {t.update.availableText}
          </>
        ) : (
          status.kind === "error" && status.message
        )}
      </span>
      <button
        type="button"
        onClick={() => void installUpdate()}
        className="btn btn-primario shrink-0 rounded-[9px] px-3 py-1 text-xs"
      >
        {installFailed ? t.common.retry : t.update.installNow}
      </button>
      {installFailed ? (
        <button
          type="button"
          onClick={dismissBanner}
          aria-label={t.common.closeNotice}
          title={t.common.close}
          className="btn grid h-7 w-7 shrink-0 place-items-center rounded-lg text-argila-suave hover:bg-areia"
        >
          <X size={15} strokeWidth={2} aria-hidden />
        </button>
      ) : (
        <button
          type="button"
          onClick={dismissBanner}
          className="btn btn-secundario shrink-0 rounded-[9px] px-3 py-1 text-xs"
        >
          {t.update.later}
        </button>
      )}
    </div>
  );
}

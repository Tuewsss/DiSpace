import { useEffect, type ReactNode } from "react";
import { FolderOpen, HardDrive, Search, TriangleAlert } from "lucide-react";
import { pickFolder } from "../lib/api";
import { useScanStore } from "../store/scanStore";
import { DriveSelector, driveLetter } from "./DriveSelector";

/** Start screen: pick a drive or a folder to scan. */
export function Home() {
  const drives = useScanStore((s) => s.drives);
  const drivesLoading = useScanStore((s) => s.drivesLoading);
  const drivesError = useScanStore((s) => s.drivesError);
  const selectedDrive = useScanStore((s) => s.selectedDrive);
  const selectDrive = useScanStore((s) => s.selectDrive);
  const loadDrives = useScanStore((s) => s.loadDrives);
  const startScan = useScanStore((s) => s.startScan);
  const lastEvent = useScanStore((s) => s.scanEvent);
  const notify = useScanStore((s) => s.notify);

  // A drive plugged in (or space freed elsewhere) shows up when the window gets focus back.
  useEffect(() => {
    const onFocus = () => void loadDrives();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadDrives]);

  const chooseFolder = async () => {
    try {
      const folder = await pickFolder();
      if (folder !== null) void startScan(folder);
    } catch (err) {
      notify(`Não deu para abrir a escolha de pasta: ${String(err)}`);
    }
  };

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-9 overflow-auto px-10 py-10">
      <div className="flex flex-col items-center gap-2.5 text-center">
        <h1 className="font-display text-[40px] font-extrabold leading-[1.05] tracking-[-0.03em]">
          O que vamos analisar hoje?
        </h1>
        <p className="text-[17px] text-argila-media">
          Escolha um disco ou uma pasta para ver o que está ocupando espaço.
        </p>
      </div>

      {lastEvent?.phase === "cancelled" && (
        <p role="status" className="rounded-full bg-selo-fundo px-4 py-1.5 text-sm font-medium text-selo-texto">
          Escaneamento cancelado. Nada foi alterado no disco.
        </p>
      )}
      {lastEvent?.phase === "error" && (
        <StateCard title="O escaneamento parou no meio" detail={lastEvent.message} />
      )}

      {drivesError !== null ? (
        <StateCard
          title="Não deu para listar os discos"
          detail={drivesError}
          action={
            <button type="button" onClick={() => void loadDrives()} className="btn btn-secundario px-4 py-2 text-sm">
              Tentar de novo
            </button>
          }
        />
      ) : drives.length === 0 ? (
        <StateCard
          icon="drive"
          title={drivesLoading ? "Procurando discos…" : "Nenhum disco encontrado"}
          detail={drivesLoading ? null : "Você ainda pode escolher uma pasta para analisar."}
        />
      ) : (
        <DriveSelector
          drives={drives}
          selected={selectedDrive}
          onSelect={selectDrive}
          onScan={(path) => void startScan(path)}
        />
      )}

      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={() => selectedDrive !== null && void startScan(selectedDrive)}
          disabled={selectedDrive === null}
          className="btn btn-primario px-[30px] py-[15px] text-base"
        >
          <Search size={18} strokeWidth={2} aria-hidden />
          Escanear {selectedDrive === null ? "" : driveLetter(selectedDrive)}
        </button>
        <button type="button" onClick={() => void chooseFolder()} className="btn btn-secundario px-6 py-[13px] text-base">
          <FolderOpen size={18} strokeWidth={2} aria-hidden />
          Escolher pasta…
        </button>
      </div>
    </main>
  );
}

/** Empty, error and "no access" states share one look: card, icon in a soft square, short text. */
function StateCard({
  title,
  detail,
  action,
  icon = "alert",
}: {
  title: string;
  detail: string | null;
  action?: ReactNode;
  icon?: "alert" | "drive";
}) {
  const Icon = icon === "alert" ? TriangleAlert : HardDrive;
  return (
    <div className="flex w-full max-w-[560px] items-start gap-4 rounded-[20px] border border-areia-borda bg-papel-claro p-5">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-selo-fundo text-selo-texto">
        <Icon size={22} strokeWidth={2} aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail !== null && <p className="mt-0.5 break-words text-sm text-argila-media">{detail}</p>}
        {action !== undefined && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

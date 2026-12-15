import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { getNode, revealInExplorer, type NodeInfo, type TreemapNode } from "../lib/api";
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL, MERGED_COLOR } from "../lib/colors";
import { formatBytes, formatCount, formatDuration, joinPath } from "../lib/format";
import { canEnter, useScanStore, type Tab } from "../store/scanStore";
import { Breadcrumb } from "./Breadcrumb";
import { ConfirmTrash } from "./ConfirmTrash";
import { ContextMenu, type ItemRef } from "./ContextMenu";
import { ExtensionsList } from "./ExtensionsList";
import { FileList } from "./FileList";
import { RescanBanner } from "./RescanBanner";
import { TopFilesList } from "./TopFilesList";
import { Treemap } from "./Treemap";

const TABS: { id: Tab; label: string }[] = [
  { id: "folders", label: "Pastas" },
  { id: "files", label: "Maiores arquivos" },
  { id: "types", label: "Por tipo" },
];

/** True when a key press is meant for a form field, not for the list. */
function typingInField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

function itemRef(node: NodeInfo | TreemapNode): ItemRef | null {
  return node.id === null ? null : { id: node.id, name: node.name, kind: node.kind, size: node.size };
}

/** The result of a finished scan: breadcrumb, treemap, tabs, actions and status bar. */
export function Browser() {
  const {
    result,
    current,
    children,
    treemap,
    breadcrumb,
    history,
    selectedId,
    navLoading,
    navError,
    tab,
    treeVersion,
    rescanJob,
    navigate,
    goBack,
    showMore,
    select,
    setTab,
    trash,
    startRescan,
    notify,
  } = useScanStore();

  const [menu, setMenu] = useState<{ x: number; y: number; item: ItemRef } | null>(null);
  const [confirm, setConfirm] = useState<ItemRef | null>(null);
  // Keyboard shortcuts are off while a menu or dialog is open.
  const overlayOpen = useRef(false);
  overlayOpen.current = menu !== null || confirm !== null;

  const enter = (node: NodeInfo) => {
    if (canEnter(node)) void navigate(node.id);
    else select(node.id); // files and empty or skipped folders are only selected
  };

  // A click on the treemap opens the first-level block it falls in, selecting the
  // grandchild that was clicked; "outros" expands the list; anything else is selected.
  const activate = (block: TreemapNode, top: TreemapNode) => {
    if (top.id === null) {
      setTab("folders");
      void showMore();
    } else if (canEnter(top)) void navigate(top.id, block === top ? null : block.id);
    else select(top.id);
  };

  const openMenu = (node: NodeInfo | TreemapNode, e: MouseEvent) => {
    e.preventDefault();
    const item = itemRef(node);
    if (item !== null) setMenu({ x: e.clientX, y: e.clientY, item });
  };

  const openFileFolder = (file: NodeInfo) => {
    setTab("folders");
    if (file.parent === null) return;
    if (file.parent === useScanStore.getState().currentId) select(file.id);
    else void navigate(file.parent, file.id);
  };

  const copyPath = (item: ItemRef) => {
    getNode(item.id)
      .then((details) => navigator.clipboard.writeText(details.path))
      .then(() => notify("Caminho copiado"))
      .catch((err: unknown) => notify(`Não foi possível copiar: ${String(err)}`));
  };

  const reveal = (item: ItemRef) => {
    revealInExplorer(item.id).catch((err: unknown) => notify(String(err)));
  };

  const closeMenu = useCallback(() => setMenu(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);

  // Backspace / Alt+← go back; ↑ ↓ move the selection; Enter opens it; Delete asks to
  // move it to the trash (the last three in the "Pastas" tab).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (overlayOpen.current || typingInField(e.target)) return;
      const state = useScanStore.getState();
      const items = state.tab === "folders" ? (state.children?.items ?? []) : [];
      const selected = items.find((n) => n.id === state.selectedId);
      if (e.key === "Backspace" || (e.altKey && e.key === "ArrowLeft")) {
        e.preventDefault();
        void state.goBack();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (items.length === 0) return;
        e.preventDefault();
        const index = items.findIndex((n) => n.id === state.selectedId);
        const next =
          index === -1
            ? 0
            : Math.min(items.length - 1, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)));
        state.select(items[next].id);
      } else if (e.key === "Enter" && selected !== undefined && canEnter(selected)) {
        e.preventDefault();
        void state.navigate(selected.id);
      } else if (e.key === "Delete" && selected !== undefined && selected.kind !== "skipped") {
        e.preventDefault();
        setConfirm(itemRef(selected));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (current === null || children === null) {
    return (
      <main className="flex-1 p-5 text-sm">
        {navError !== null ? (
          <p className="rounded border border-rose-800 bg-rose-950/40 p-3 text-rose-300">
            Não foi possível abrir o resultado: {navError}
          </p>
        ) : (
          <p className="text-slate-500">Abrindo o resultado…</p>
        )}
      </main>
    );
  }

  const folder = current.node;
  const showAllocated = folder.allocated !== null;
  const selected = children.items.find((n) => n.id === selectedId) ?? null;

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 p-5">
      <Breadcrumb
        crumbs={breadcrumb}
        canGoBack={history.length > 0}
        onNavigate={(id) => void navigate(id)}
        onBack={() => void goBack()}
      />

      {rescanJob !== null && <RescanBanner job={rescanJob} />}

      <div className="flex items-baseline justify-between gap-4">
        <h2 className="truncate text-sm text-slate-400" title={current.path}>
          {current.path}
        </h2>
        <span className="shrink-0 text-sm tabular-nums text-slate-300">
          {formatBytes(folder.size)}
          {folder.allocated !== null && (
            <span className="text-slate-500"> ({formatBytes(folder.allocated)} em disco)</span>
          )}{" "}
          · {formatCount(folder.fileCount)} arquivos
          {navLoading && <span className="ml-2 text-slate-500">carregando…</span>}
        </span>
      </div>

      {navError !== null && (
        <p className="rounded border border-rose-800 bg-rose-950/40 p-2 text-sm text-rose-300">
          {navError}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(22rem,38%)] gap-3">
        <div className="flex min-h-0 flex-col gap-2">
          <div className="min-h-0 flex-1">
            {treemap !== null && (
              <Treemap
                data={treemap}
                basePath={current.path}
                selectedId={selectedId}
                onActivate={activate}
                onContextMenu={openMenu}
              />
            )}
          </div>
          <Legend />
        </div>

        <section className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-slate-800">
          <div role="tablist" className="flex shrink-0 border-b border-slate-800 bg-slate-900/60 text-sm">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 ${
                  tab === t.id
                    ? "border-b-2 border-sky-500 text-slate-100"
                    : "border-b-2 border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {tab === "folders" && (
            <FileList
              page={children}
              parentSize={folder.size}
              showAllocated={showAllocated}
              selectedId={selectedId}
              onSelect={select}
              onEnter={enter}
              onShowMore={() => void showMore()}
              onContextMenu={openMenu}
            />
          )}
          {tab === "files" && (
            <TopFilesList
              folderId={folder.id}
              folderPath={current.path}
              folderSize={folder.size}
              showAllocated={showAllocated}
              version={treeVersion}
              selectedId={selectedId}
              onSelect={select}
              onOpen={openFileFolder}
              onContextMenu={openMenu}
            />
          )}
          {tab === "types" && (
            <ExtensionsList
              folderId={folder.id}
              folderSize={folder.size}
              showAllocated={showAllocated}
              version={treeVersion}
            />
          )}
        </section>
      </div>

      <footer className="flex items-center gap-4 text-xs text-slate-500">
        <span className="min-w-0 flex-1 truncate">
          {selected !== null
            ? `${joinPath(current.path, selected.name)} — ${formatBytes(selected.size)}`
            : "Duplo clique ou Enter abre a pasta; Backspace volta; clique direito mostra as ações."}
        </span>
        {result !== null && (
          <span className="shrink-0 tabular-nums">
            Varredura: {formatCount(result.files)} arquivos · {formatCount(result.dirs)} pastas ·{" "}
            {formatDuration(result.elapsedMs)}
          </span>
        )}
        {result !== null && result.skipped > 0 && (
          <span
            className="shrink-0 text-amber-400"
            title="Pastas sem acesso, atalhos de pasta (junctions/links) e erros de leitura"
          >
            ⚠ {formatCount(result.skipped)} ignorados
          </span>
        )}
      </footer>

      {menu !== null && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          item={menu.item}
          onReveal={() => reveal(menu.item)}
          onCopyPath={() => copyPath(menu.item)}
          onRescan={() => void startRescan(menu.item.id, menu.item.name)}
          onTrash={() => setConfirm(menu.item)}
          onClose={closeMenu}
        />
      )}

      {confirm !== null && (
        <ConfirmTrash
          item={confirm}
          onConfirm={() => trash(confirm.id)}
          onDone={(outcome) => {
            setConfirm(null);
            notify(`${formatBytes(outcome.freedBytes)} movidos para a lixeira`);
          }}
          onCancel={closeConfirm}
        />
      )}
    </main>
  );
}

/** Category colors of the treemap, so color is never the only cue. */
function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
      {CATEGORIES.map((category) => (
        <li key={category} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm"
            style={{ background: CATEGORY_COLOR[category] }}
          />
          {CATEGORY_LABEL[category]}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: MERGED_COLOR }} />
        Itens pequenos agrupados
      </li>
    </ul>
  );
}

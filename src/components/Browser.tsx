import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { getNode, revealInExplorer, type NodeId, type NodeInfo, type TreemapNode } from "../lib/api";
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from "../lib/colors";
import { formatBytes, formatCount, joinPath } from "../lib/format";
import { canEnter, useScanStore, type Tab } from "../store/scanStore";
import { Breadcrumb } from "./Breadcrumb";
import { ConfirmTrash } from "./ConfirmTrash";
import { ContextMenu, type ItemRef } from "./ContextMenu";
import { ExtensionsList } from "./ExtensionsList";
import { FileList } from "./FileList";
import { RescanBanner } from "./RescanBanner";
import { StateCard } from "./StateCard";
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
  // First-level item under the mouse in the treemap; its list row is highlighted.
  const [hoverId, setHoverId] = useState<NodeId | null>(null);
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
      <main className="flex flex-1 items-center justify-center p-10">
        {navError !== null ? (
          <StateCard title="Não deu para abrir o resultado" detail={navError} />
        ) : (
          <p className="text-sm text-argila-suave">Abrindo o resultado…</p>
        )}
      </main>
    );
  }

  const folder = current.node;
  const showAllocated = folder.allocated !== null;
  const selected = children.items.find((n) => n.id === selectedId) ?? null;
  const skipped = result?.skipped ?? 0;

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 px-5">
        <Breadcrumb
          crumbs={breadcrumb}
          canGoBack={history.length > 0}
          onNavigate={(id) => void navigate(id)}
          onBack={() => void goBack()}
          summary={
            <>
              {formatBytes(folder.size)}
              {folder.allocated !== null && ` (${formatBytes(folder.allocated)} em disco)`} ·{" "}
              {formatCount(folder.fileCount)} arquivos
            </>
          }
        />
        {navLoading && <span className="shrink-0 text-xs text-argila-suave">carregando…</span>}
      </div>

      {(rescanJob !== null || navError !== null) && (
        <div className="flex shrink-0 flex-col gap-2 px-5 pb-3">
          {rescanJob !== null && <RescanBanner job={rescanJob} />}
          {navError !== null && (
            <p role="alert" className="rounded-xl bg-selo-fundo px-3.5 py-2 text-sm text-selo-texto">
              {navError}
            </p>
          )}
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-4 px-5 pb-4">
        <section
          aria-label="Mapa da pasta"
          className="flex min-w-0 flex-1 flex-col gap-2.5 rounded-[18px] border border-areia-borda bg-papel-claro p-2.5"
        >
          <div className="min-h-0 flex-1">
            {treemap !== null && (
              <Treemap
                data={treemap}
                basePath={current.path}
                selectedId={selectedId}
                onActivate={activate}
                onContextMenu={openMenu}
                onHover={setHoverId}
              />
            )}
          </div>
          <Legend />
        </section>

        <section
          role="tabpanel"
          aria-label={TABS.find((t) => t.id === tab)?.label}
          className="flex w-[360px] shrink-0 flex-col overflow-hidden rounded-[18px] border border-areia-borda bg-papel-claro"
        >
          {tab === "folders" && (
            <FileList
              page={children}
              parentSize={folder.size}
              showAllocated={showAllocated}
              selectedId={selectedId}
              highlightId={hoverId}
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

      <footer className="flex h-11 shrink-0 items-center gap-4 border-t border-areia-forte bg-areia px-5">
        <div role="tablist" aria-label="Visões" className="flex shrink-0 gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`btn rounded-[9px] px-3.5 py-[7px] text-[13px] ${
                tab === t.id ? "bg-papel-claro text-argila" : "text-argila-media hover:bg-papel-claro/60"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span
          className="min-w-0 flex-1 truncate text-center font-mono text-xs text-argila-suave"
          title={selected === null ? undefined : joinPath(current.path, selected.name)}
        >
          {selected !== null
            ? `${joinPath(current.path, selected.name)} · ${formatBytes(selected.size)}`
            : "Duplo clique abre a pasta · Backspace volta · clique direito mostra as ações"}
        </span>
        {skipped > 0 && (
          <span
            className="shrink-0 text-xs font-semibold text-selo-texto"
            title="Pastas que o Windows não deixou ler, atalhos de pasta (junctions) e erros de leitura"
          >
            {formatCount(skipped)} {skipped === 1 ? "pasta" : "pastas"} sem acesso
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
    <ul aria-label="Legenda" className="flex flex-wrap items-center gap-x-3.5 gap-y-1 px-1 pb-0.5 text-xs text-argila-media">
      {CATEGORIES.map((category) => (
        <li key={category} className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CATEGORY_COLOR[category] }} />
          {CATEGORY_LABEL[category]}
        </li>
      ))}
    </ul>
  );
}

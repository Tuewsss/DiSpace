import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { ChevronLeft } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import {
  getNode,
  revealInExplorer,
  uninstall,
  type Crumb,
  type KnownEntry,
  type NodeId,
  type NodeInfo,
  type TreemapNode,
} from "../../lib/api";
import { CATEGORIES, CATEGORY_COLOR, CATEGORY_LABEL } from "../../lib/colors";
import { formatBytes, formatCount, joinPath, sentence } from "../../lib/format";
import { ctrl, isReload, isTyping, overlayOpen } from "../../lib/keys";
import { canEnter, useScanStore, type FilesView, type Tab } from "../../store/scanStore";
import { Breadcrumb } from "./Breadcrumb";
import { CleanList } from "../tabs/CleanList";
import { ConfirmTrash } from "../dialogs/ConfirmTrash";
import { ConfirmUninstall } from "../dialogs/ConfirmUninstall";
import { ContextMenu, type ItemRef } from "./ContextMenu";
import { DuplicatesList } from "../tabs/DuplicatesList";
import { ExtensionsList } from "../tabs/ExtensionsList";
import { FileList } from "../tabs/FileList";
import { KnownList } from "../tabs/KnownList";
import { RescanBanner } from "./RescanBanner";
import { SearchBox } from "./SearchBox";
import { SearchList } from "../tabs/SearchList";
import { StateCard } from "../common/StateCard";
import { SummaryPanel } from "../tabs/SummaryPanel";
import { TopFilesList } from "../tabs/TopFilesList";
import { Treemap } from "./Treemap";

const TABS: { id: Tab; label: string }[] = [
  { id: "summary", label: "Resumo" },
  { id: "folders", label: "Pastas" },
  { id: "files", label: "Arquivos" },
  { id: "known", label: "Jogos e apps" },
  { id: "clean", label: "Limpar" },
];

/** The views inside the "Arquivos" tab. */
const FILES_VIEWS: { id: FilesView; label: string }[] = [
  { id: "largest", label: "Maiores" },
  { id: "types", label: "Por tipo" },
  { id: "duplicates", label: "Duplicados" },
];

/** Copies the full path of item `id` and says so. */
function copyPath(id: NodeId, notify: (message: string) => void) {
  getNode(id)
    .then((details) => navigator.clipboard.writeText(details.path))
    .then(() => notify("Caminho copiado"))
    .catch((err: unknown) => notify(sentence(`Não deu para copiar o caminho: ${String(err)}`)));
}

function itemRef(node: NodeInfo | TreemapNode): ItemRef | null {
  return node.id === null
    ? null
    : {
        id: node.id,
        name: node.known?.name ?? node.name,
        kind: node.kind,
        size: node.size,
        canUninstall: node.known?.canUninstall ?? false,
      };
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
    future,
    selectedId,
    navLoading,
    navError,
    tab,
    treeVersion,
    rescanJob,
    navigate,
    goBack,
    goForward,
    showMore,
    select,
    tabBack,
    setTab,
    leaveTab,
    setKnownFilter,
    filesView,
    setFilesView,
    search,
    scanPath,
    trash,
    clean,
    startRescan,
    notify,
  } = useScanStore(
    useShallow((s) => ({
      result: s.result,
      current: s.current,
      children: s.children,
      treemap: s.treemap,
      breadcrumb: s.breadcrumb,
      history: s.history,
      future: s.future,
      selectedId: s.selectedId,
      navLoading: s.navLoading,
      navError: s.navError,
      tab: s.tab,
      treeVersion: s.treeVersion,
      rescanJob: s.rescanJob,
      navigate: s.navigate,
      goBack: s.goBack,
      goForward: s.goForward,
      showMore: s.showMore,
      select: s.select,
      tabBack: s.tabBack,
      setTab: s.setTab,
      leaveTab: s.leaveTab,
      setKnownFilter: s.setKnownFilter,
      filesView: s.filesView,
      setFilesView: s.setFilesView,
      search: s.search,
      scanPath: s.scanPath,
      trash: s.trash,
      clean: s.clean,
      startRescan: s.startRescan,
      notify: s.notify,
    })),
  );

  const [menu, setMenu] = useState<{ x: number; y: number; item: ItemRef } | null>(null);
  // First-level item under the mouse in the treemap; its list row is highlighted.
  const [hoverId, setHoverId] = useState<NodeId | null>(null);
  const [confirm, setConfirm] = useState<ItemRef | null>(null);
  const [uninstallTarget, setUninstallTarget] = useState<ItemRef | null>(null);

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

  // From the search results: show the item in the map and keep the results on screen.
  const showInMap = (node: NodeInfo) => {
    if (canEnter(node)) void navigate(node.id);
    else if (node.parent === useScanStore.getState().currentId) select(node.id);
    else if (node.parent !== null) void navigate(node.parent, node.id);
  };

  const openFileFolder = (file: NodeInfo) => {
    setTab("folders");
    if (file.parent === null) return;
    if (file.parent === useScanStore.getState().currentId) select(file.id);
    else void navigate(file.parent, file.id);
  };

  // From "Jogos e apps" and "Resumo": a folder opens in the folder view; a file (pagefile.sys...)
  // or an empty folder opens its parent with it selected.
  // `fromSummary`: "voltar" returns to the "Resumo" tab.
  const openNode = (id: NodeId, fromSummary = false) => {
    getNode(id)
      .then(({ node }) => {
        if (fromSummary) leaveTab("folders");
        else setTab("folders");
        if (canEnter(node)) void navigate(node.id);
        else if (node.parent !== null) void navigate(node.parent, node.id);
      })
      .catch((err: unknown) => notify(sentence(String(err))));
  };

  // Right click on a line of "Jogos e apps": the same menu as in the folder view.
  const openKnownMenu = (entry: KnownEntry, e: MouseEvent) => {
    e.preventDefault();
    const { clientX: x, clientY: y } = e;
    getNode(entry.nodeId)
      .then(({ node }) => {
        const item = itemRef(node);
        if (item !== null) setMenu({ x, y, item });
      })
      .catch((err: unknown) => notify(sentence(String(err))));
  };

  const reveal = (item: ItemRef) => {
    revealInExplorer(item.id).catch((err: unknown) => notify(sentence(String(err))));
  };

  const closeMenu = useCallback(() => setMenu(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  const closeUninstall = useCallback(() => setUninstallTarget(null), []);

  // Result shortcuts (the full list is in ShortcutsDialog). The list ones (↑ ↓ Home End
  // Enter Delete) work in the "Pastas" tab; the others in any tab.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (overlayOpen()) return;
      // Ctrl+F opens the name search, or puts the cursor back in it (also while typing there).
      if (ctrl(e) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        const { search, setSearch } = useScanStore.getState();
        if (search === null) setSearch("");
        else window.dispatchEvent(new Event("dispace:focus-search"));
        return;
      }
      if (isTyping(e.target)) return;
      const state = useScanStore.getState();
      // The list keys move in "Pastas" only while it is on screen (not under the search).
      const items = state.tab === "folders" && state.search === null ? (state.children?.items ?? []) : [];
      const selected = items.find((n) => n.id === state.selectedId);
      const tabKey = ctrl(e) ? TABS.findIndex((_, i) => e.key === String(i + 1)) : -1;

      if (e.key === "Backspace" || (e.altKey && e.key === "ArrowLeft")) {
        e.preventDefault();
        void state.goBack();
      } else if (e.altKey && e.key === "ArrowRight") {
        e.preventDefault();
        void state.goForward();
      } else if (e.altKey && e.key === "ArrowUp") {
        e.preventDefault();
        const parent = state.breadcrumb[state.breadcrumb.length - 2] as Crumb | undefined;
        if (parent !== undefined) void state.navigate(parent.id, state.currentId);
      } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key) && !e.altKey) {
        if (items.length === 0) return;
        e.preventDefault();
        const index = items.findIndex((n) => n.id === state.selectedId);
        const last = items.length - 1;
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : index === -1
                ? 0
                : Math.min(last, Math.max(0, index + (e.key === "ArrowDown" ? 1 : -1)));
        state.select(items[next].id);
      } else if (e.key === "Enter" && selected !== undefined && canEnter(selected)) {
        e.preventDefault();
        void state.navigate(selected.id);
      } else if (e.key === "Delete" && selected !== undefined && selected.kind !== "skipped") {
        e.preventDefault();
        setConfirm(itemRef(selected));
      } else if (e.key === "Escape" && state.selectedId !== null) {
        state.select(null);
      } else if (e.key === "Escape" && state.search !== null) {
        state.setSearch(null);
      } else if (ctrl(e) && e.key.toLowerCase() === "c" && state.selectedId !== null) {
        e.preventDefault();
        copyPath(state.selectedId, state.notify);
      } else if (tabKey !== -1) {
        e.preventDefault();
        state.setTab(TABS[tabKey].id);
      } else if (isReload(e) && state.scanPath !== null && state.rescanJob === null) {
        void state.startScan(state.scanPath);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The mouse side buttons ("voltar" = button 3, "avançar" = button 4), as in a web browser.
  // Their default is cancelled on press and release so the webview never navigates by itself.
  useEffect(() => {
    const isSideButton = (e: globalThis.MouseEvent) => e.button === 3 || e.button === 4;
    const onDown = (e: globalThis.MouseEvent) => {
      if (isSideButton(e)) e.preventDefault();
    };
    const onUp = (e: globalThis.MouseEvent) => {
      if (!isSideButton(e)) return;
      e.preventDefault();
      if (overlayOpen()) return;
      const state = useScanStore.getState();
      void (e.button === 3 ? state.goBack() : state.goForward());
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
    };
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
          canGoBack={history.length > 0 || tabBack !== null}
          canGoForward={future.length > 0}
          onNavigate={(id) => void navigate(id)}
          onBack={() => void goBack()}
          onForward={() => void goForward()}
          summary={
            <>
              {formatBytes(folder.size)}
              {folder.allocated !== null && ` (${formatBytes(folder.allocated)} em disco)`} ·{" "}
              {formatCount(folder.fileCount)} arquivos
            </>
          }
        />
        {navLoading && <span className="shrink-0 text-xs text-argila-suave">carregando…</span>}
        <SearchBox />
      </div>

      {(rescanJob !== null || navError !== null) && (
        <div className="flex shrink-0 flex-col gap-2 px-5 pb-3">
          {rescanJob !== null && <RescanBanner job={rescanJob} />}
          {navError !== null && (
            <p role="alert" className="rounded-xl bg-selo-fundo px-3.5 py-2 text-sm text-selo-texto">
              {sentence(`Não deu para abrir a pasta: ${navError}`)}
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
            {folder.size === 0 ? (
              <div className="grid h-full place-items-center p-6">
                {children.items.length === 0 && children.others === null ? (
                  <StateCard icon="folder" title="Esta pasta está vazia" detail="Não há nenhum arquivo ou pasta aqui dentro." />
                ) : (
                  <StateCard
                    icon="folder"
                    title="Nada aqui ocupa espaço"
                    detail="Os arquivos desta pasta têm 0 B. Eles aparecem na lista ao lado."
                  />
                )}
              </div>
            ) : treemap !== null && (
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
          {search !== null ? (
            <SearchList
              query={search}
              rootPath={scanPath ?? current.path}
              version={treeVersion}
              selectedId={selectedId}
              onSelect={select}
              onOpen={showInMap}
              onContextMenu={openMenu}
            />
          ) : (
            <>
              {tab === "summary" && (
                <SummaryPanel
                  version={treeVersion}
                  onShowKnown={(filter) => {
                    setKnownFilter(filter);
                    leaveTab("known");
                  }}
                  onShowClean={() => leaveTab("clean")}
                  onShowFolders={() => leaveTab("folders")}
                  onOpen={(id) => openNode(id, true)}
                />
              )}
              {tabBack !== null && tab !== tabBack.tab && (
                <button
                  type="button"
                  onClick={() => void goBack()}
                  className="btn flex shrink-0 items-center gap-1 border-b border-areia px-3.5 py-2 text-xs font-semibold text-selo-texto hover:bg-linha-hover"
                >
                  <ChevronLeft size={14} strokeWidth={2.5} aria-hidden />
                  Voltar ao {TABS.find((t) => t.id === tabBack.tab)?.label}
                </button>
              )}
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
                <div role="radiogroup" aria-label="Ver" className="flex shrink-0 gap-1 border-b border-areia bg-areia/40 px-3.5 py-2">
                  {FILES_VIEWS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={filesView === v.id}
                      onClick={() => setFilesView(v.id)}
                      className={`btn flex-1 rounded-[8px] px-2.5 py-1 text-xs ${
                        filesView === v.id ? "bg-papel-claro font-semibold text-argila" : "text-argila-media hover:bg-papel-claro/60"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}
              {tab === "files" && filesView === "largest" && (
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
              {tab === "files" && filesView === "types" && (
                <ExtensionsList
                  folderId={folder.id}
                  folderSize={folder.size}
                  showAllocated={showAllocated}
                  version={treeVersion}
                />
              )}
              {tab === "files" && filesView === "duplicates" && (
                <DuplicatesList
                  folderId={folder.id}
                  folderName={breadcrumb[breadcrumb.length - 1]?.name ?? current.path}
                  folderPath={current.path}
                  version={treeVersion}
                  selectedId={selectedId}
                  onSelect={select}
                  onOpen={openFileFolder}
                  onContextMenu={openMenu}
                />
              )}
              {tab === "known" && (
                <KnownList
                  total={result?.totalBytes ?? folder.size}
                  version={treeVersion}
                  onOpen={(entry) => openNode(entry.nodeId)}
                  onContextMenu={openKnownMenu}
                />
              )}
              {tab === "clean" && <CleanList version={treeVersion} />}
            </>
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
            : "Duplo clique abre a pasta · Backspace volta · ? mostra os atalhos"}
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
          onCopyPath={() => copyPath(menu.item.id, notify)}
          onRescan={() => void startRescan(menu.item.id, menu.item.name)}
          onUninstall={() => setUninstallTarget(menu.item)}
          onTrash={() => setConfirm(menu.item)}
          onClose={closeMenu}
        />
      )}

      {confirm !== null && (
        <ConfirmTrash
          item={confirm}
          onTrash={() => trash(confirm.id)}
          onClean={() => clean([confirm.id])}
          onUninstall={() => uninstall(confirm.id)}
          onDone={(message) => {
            setConfirm(null);
            notify(message);
          }}
          onCancel={closeConfirm}
        />
      )}

      {uninstallTarget !== null && (
        <ConfirmUninstall
          item={uninstallTarget}
          onConfirm={() => uninstall(uninstallTarget.id)}
          onDone={() => {
            setUninstallTarget(null);
            notify("Desinstalador aberto. Quando terminar, re-escaneie a pasta para ver o espaço liberado");
          }}
          onCancel={closeUninstall}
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

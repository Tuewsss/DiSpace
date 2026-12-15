import type { ReactNode } from "react";
import logo from "../assets/logo-terracota.png";

interface Props {
  /** Shown right after the name (drive pill, status). */
  left?: ReactNode;
  /** Actions on the right. */
  right?: ReactNode;
}

/** The bar on top of every screen: logo, name and per-screen actions. */
export function TopBar({ left, right }: Props) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-areia-forte bg-areia px-5">
      <div className="flex items-center gap-2.5">
        <img src={logo} alt="" className="h-7 w-[26px] object-contain" />
        <span className="font-display text-[19px] font-extrabold tracking-[-0.02em]">DiSpace</span>
      </div>
      {left}
      <div className="ml-auto flex items-center gap-2">{right}</div>
    </header>
  );
}

/** Monospace pill with the drive or folder being looked at ("C: 476 GB"). */
export function DrivePill({ children, onClick, title }: { children: ReactNode; onClick?: () => void; title?: string }) {
  const className =
    "rounded-[10px] border border-areia-forte bg-papel-claro px-3 py-1 font-mono text-[13px] text-argila";
  if (onClick === undefined) return <span className={className}>{children}</span>;
  return (
    <button type="button" onClick={onClick} title={title} className={`${className} transition-colors hover:border-borda-botao`}>
      {children}
    </button>
  );
}

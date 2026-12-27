import type { ReactNode } from "react";

/** Moldura das telas da vitrine: o cartão, o nome lido por leitores de tela e o aviso de que os dados são de exemplo. */
export function MockCard({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div
      data-neve
      role="group"
      aria-label={label}
      className="w-full min-w-0 rounded-[22px] border border-areia-borda bg-papel-claro p-4 shadow-flutuante sm:p-5"
    >
      {children}
      <p className="m-0 px-1 pt-3 text-xs text-argila-suave">{note}</p>
    </div>
  );
}

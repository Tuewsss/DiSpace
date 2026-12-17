import type { ReactNode } from "react";
import { useReveal } from "../lib/reveal";

/** Building blocks of the documentation page. */

export function DocSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const ref = useReveal<HTMLElement>();
  return (
    <section
      ref={ref}
      id={id}
      aria-labelledby={`${id}-titulo`}
      className="reveal-item flex min-w-0 flex-col gap-4 border-t border-areia-forte pt-8 sm:pt-10"
    >
      <h2 id={`${id}-titulo`} className="m-0 text-[24px] leading-tight font-bold tracking-[-0.02em] sm:text-[28px]">
        <a href={`#${id}`} className="text-argila no-underline hover:text-destaque-texto">
          {title}
        </a>
      </h2>
      <div className="flex flex-col gap-4 text-argila-media">{children}</div>
    </section>
  );
}

export function SubTitle({ children }: { children: ReactNode }) {
  return <h3 className="m-0 mt-2 font-sans text-lg font-semibold text-argila">{children}</h3>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-areia-forte bg-papel-claro px-1.5 py-0.5 font-mono text-[13px] text-argila">
      {children}
    </kbd>
  );
}

/** A name exactly as it appears on screen (button, menu item, tab). */
export function Ui({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-argila">{children}</strong>;
}

export function Path({ children }: { children: ReactNode }) {
  return <code className="rounded-md bg-areia px-1.5 py-0.5 font-mono text-[14px] text-argila">{children}</code>;
}

export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-[18px] border border-areia-borda bg-papel-claro p-4 sm:p-5">
      <p className="m-0 mb-1 font-semibold text-argila">{title}</p>
      <div className="flex flex-col gap-2">{children}</div>
    </aside>
  );
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 marker:font-mono marker:text-destaque-texto sm:pl-6">{children}</ol>;
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-disc flex-col gap-2 pl-5 marker:text-terracota sm:pl-6">{children}</ul>;
}

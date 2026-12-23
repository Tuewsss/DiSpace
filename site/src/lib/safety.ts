import { Check, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import { tr } from "./i18n";

export type Safety = "safe" | "caution" | "keep";

/** As marcações do app, com os mesmos nomes. Cada uma tem ícone e texto, para não depender só da cor. */
export const SAFETY: Record<Safety, { icon: LucideIcon; label: string; background: string; text: string }> = {
  safe: { icon: Check, label: tr("Pode limpar", "Safe to clean"), background: "bg-ocre-fundo", text: "text-ocre-texto" },
  caution: { icon: TriangleAlert, label: tr("Cuidado", "Careful"), background: "bg-selo-fundo", text: "text-selo-texto" },
  keep: { icon: Lock, label: tr("Não mexer", "Don't touch"), background: "bg-selo-rosa-fundo", text: "text-destaque-texto" },
};

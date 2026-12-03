"use client";
import { cn } from "@/shared/utils/classes";

/** Botões de escolha única (Dia · Semana · Mês). */
export function Segmentos<T extends string>({
  valor,
  opcoes,
  aoMudar,
  rotulo,
}: {
  valor: T;
  opcoes: { valor: T; rotulo: string }[];
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="inline-flex rounded-md border bg-muted p-0.5">
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          onClick={() => aoMudar(o.valor)}
          className={cn(
            "rounded-[calc(var(--radius)-6px)] px-3 py-1 text-sm font-medium text-muted-foreground transition-colors cursor-pointer",
            o.valor === valor && "bg-card text-foreground shadow-xs",
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

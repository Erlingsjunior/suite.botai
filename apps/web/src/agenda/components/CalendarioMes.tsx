"use client";
import { useLocale, useTranslations } from "next-intl";
import type { Agendamento } from "@suite/cliente/tipos";
import { cn } from "@/shared/utils/classes";
import { dataLocal } from "@/shared/utils/datas";
import { formatarDia } from "@/shared/utils/formatos";
import { CardAgendamento } from "./CardAgendamento";

const MAX_POR_DIA = 3;

/** Visão do mês: cada dia com os primeiros cards e "+N". Clicar no dia abre a visão do dia. */
export function CalendarioMes({
  dias,
  mesAtual,
  agendamentos,
  fuso,
  hoje,
  aoAbrir,
  aoAbrirDia,
}: {
  dias: string[];
  mesAtual: string;
  agendamentos: Agendamento[];
  fuso: string;
  hoje: string;
  aoAbrir: (id: string) => void;
  aoAbrirDia: (dia: string) => void;
}) {
  const idioma = useLocale();
  const t = useTranslations("agenda");
  const porDia = new Map<string, Agendamento[]>();
  for (const a of agendamentos) {
    const d = dataLocal(new Date(a.inicio), fuso);
    porDia.set(d, [...(porDia.get(d) ?? []), a]);
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground">
        {dias.slice(0, 7).map((d) => (
          <div key={d} className="py-2 capitalize">
            {formatarDia(d, idioma, { weekday: "short" })}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {dias.map((dia) => {
          const lista = porDia.get(dia) ?? [];
          const foraDoMes = dia.slice(0, 7) !== mesAtual.slice(0, 7);
          return (
            <div key={dia} className={cn("min-h-28 border-b border-l p-1 first:border-l-0 [&:nth-child(7n+1)]:border-l-0", foraDoMes && "bg-muted/40")}>
              <button
                type="button"
                onClick={() => aoAbrirDia(dia)}
                className={cn(
                  "mb-1 rounded-full px-1.5 text-xs tabular-nums hover:bg-accent cursor-pointer",
                  foraDoMes && "text-muted-foreground",
                  dia === hoje && "bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                {formatarDia(dia, idioma, { day: "numeric" })}
              </button>
              <div className="grid gap-0.5">
                {lista.slice(0, MAX_POR_DIA).map((a) => (
                  <CardAgendamento key={a.id} agendamento={a} fuso={fuso} compacto aoAbrir={() => aoAbrir(a.id)} />
                ))}
                {lista.length > MAX_POR_DIA ? (
                  <button type="button" onClick={() => aoAbrirDia(dia)} className="text-left text-xs text-muted-foreground hover:underline cursor-pointer">
                    {t("mais", { n: lista.length - MAX_POR_DIA })}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

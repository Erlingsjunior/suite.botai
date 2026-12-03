"use client";
import { useLocale, useTranslations } from "next-intl";
import { TriangleAlertIcon } from "lucide-react";
import type { HorarioLivre } from "@suite/cliente/tipos";
import { formatarHora } from "@/shared/utils/formatos";

/** Erro ao marcar/remarcar. No "horário ocupado", oferece as sugestões que o servidor mandou. */
export function AlertaConflito({
  mensagem,
  sugestoes,
  fuso,
  aoEscolher,
}: {
  mensagem: string;
  sugestoes: HorarioLivre[];
  fuso: string;
  aoEscolher: (s: HorarioLivre) => void;
}) {
  const t = useTranslations("agendamento");
  const idioma = useLocale();
  return (
    <div role="alert" className="grid gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
      <p className="flex items-start gap-2 font-medium text-destructive">
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        {mensagem}
      </p>
      {sugestoes.length ? (
        <div className="grid gap-1.5">
          <span className="text-muted-foreground">{t("sugestoes")}</span>
          <div className="flex flex-wrap gap-1.5">
            {sugestoes.map((s) => (
              <button
                key={`${s.inicio}-${s.profissionalId}`}
                type="button"
                onClick={() => aoEscolher(s)}
                className="rounded-md border bg-card px-2 py-1 tabular-nums hover:bg-accent cursor-pointer"
              >
                {formatarHora(s.inicio, fuso, idioma)}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

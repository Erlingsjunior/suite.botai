"use client";
import { useLocale, useTranslations } from "next-intl";
import { useListarHorariosLivres } from "@suite/cliente";
import type { HorarioLivre, Profissional } from "@suite/cliente/tipos";
import { cn } from "@/shared/utils/classes";
import { formatarHora } from "@/shared/utils/formatos";
import { Entrada, Rotulo } from "@/shared/ui/campos";

export type Escolha = { inicio: string; profissionalId: string } | null;

/**
 * Mostra os horários livres de verdade (da API) e deixa digitar outro horário.
 * Outro horário vai direto para o servidor, que recusa se estiver ocupado.
 */
export function SeletorDeHorario({
  itemId,
  data,
  profissionalId,
  ignorarAgendamentoId,
  fuso,
  profissionais,
  escolha,
  aoEscolher,
  horaManual,
  aoMudarHoraManual,
}: {
  itemId: string;
  data: string;
  profissionalId: string;
  ignorarAgendamentoId?: string;
  fuso: string;
  profissionais: Profissional[];
  escolha: Escolha;
  aoEscolher: (e: Escolha) => void;
  horaManual: string;
  aoMudarHoraManual: (h: string) => void;
}) {
  const t = useTranslations("agendamento");
  const tc = useTranslations("comum");
  const idioma = useLocale();
  const livres = useListarHorariosLivres(
    {
      params: {
        itemId,
        data,
        ...(profissionalId ? { profissionalId } : {}),
        ...(ignorarAgendamentoId ? { ignorarAgendamentoId } : {}),
      },
    },
    { query: { enabled: Boolean(itemId && data) } },
  );
  const nome = (id: string) => profissionais.find((p) => p.id === id)?.nome ?? "";

  if (!itemId) return <p className="text-sm text-muted-foreground">{t("escolhaServico")}</p>;

  return (
    <div className="grid gap-3">
      <div className="grid gap-1.5">
        <Rotulo>{t("horariosLivres")}</Rotulo>
        {livres.isLoading ? (
          <p className="text-sm text-muted-foreground">{tc("carregando")}</p>
        ) : livres.data?.horarios.length ? (
          <div className="grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4" role="listbox" aria-label={t("horariosLivres")}>
            {livres.data.horarios.map((h: HorarioLivre) => {
              const ativo = escolha?.inicio === h.inicio && escolha.profissionalId === h.profissionalId;
              return (
                <button
                  key={`${h.inicio}-${h.profissionalId}`}
                  type="button"
                  role="option"
                  aria-selected={ativo}
                  onClick={() => {
                    aoMudarHoraManual("");
                    aoEscolher({ inicio: h.inicio, profissionalId: h.profissionalId });
                  }}
                  className={cn(
                    "rounded-md border px-2 py-1.5 text-sm tabular-nums transition-colors hover:bg-accent cursor-pointer",
                    ativo && "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
                  )}
                >
                  {formatarHora(h.inicio, fuso, idioma)}
                  {!profissionalId ? <span className="block truncate text-[11px] opacity-80">{nome(h.profissionalId)}</span> : null}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("nenhumHorario")}</p>
        )}
      </div>
      {profissionalId ? (
        <div className="grid gap-1.5">
          <Rotulo htmlFor="hora-manual">{t("outroHorario")}</Rotulo>
          <Entrada
            id="hora-manual"
            type="time"
            step={300}
            className="w-32"
            value={horaManual}
            onChange={(e) => {
              aoMudarHoraManual(e.target.value);
              aoEscolher(null);
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

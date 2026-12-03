"use client";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClockIcon, PhoneIcon } from "lucide-react";
import type { Agendamento } from "@suite/cliente/tipos";
import { Botao } from "@/shared/ui/botao";
import { ConteudoDialogo, DescricaoDialogo, Dialogo, TituloDialogo } from "@/shared/ui/dialogo";
import { formatarDataHora, formatarFaixa } from "@/shared/utils/formatos";
import { formatarTelefone } from "@/shared/utils/telefone";
import { formatarCentavos } from "@/shared/utils/moeda";
import { podeRemarcar, proximosStatus } from "../server/regras";
import { useMudarStatus } from "../hooks/useAcoesDaAgenda";
import { SeloStatus } from "./CardAgendamento";

export function DialogoDetalhes({
  agendamento: a,
  fuso,
  aoFechar,
  aoRemarcar,
}: {
  agendamento: Agendamento;
  fuso: string;
  aoFechar: () => void;
  aoRemarcar: () => void;
}) {
  const t = useTranslations();
  const idioma = useLocale();
  const mudar = useMudarStatus();
  const linha = (rotulo: string, valor: React.ReactNode) => (
    <div className="grid grid-cols-[7rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-muted-foreground">{rotulo}</dt>
      <dd>{valor}</dd>
    </div>
  );

  // "Faltou" só aparece depois da hora marcada (o servidor também confere).
  const acoes = proximosStatus(a.status).filter((s) => s !== "faltou" || new Date(a.inicio) <= new Date());
  return (
    <Dialogo open onOpenChange={(x) => !x && aoFechar()}>
      <ConteudoDialogo rotuloFechar={t("comum.fechar")}>
        <div className="flex items-start gap-3 pr-6">
          <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: a.profissionalCor }} aria-hidden />
          <div className="grid gap-1">
            <TituloDialogo>
              {a.origem === "bot" ? "🤖 " : ""}
              {a.cliente.nome}
            </TituloDialogo>
            <DescricaoDialogo>
              {a.itemNome} · {formatarDataHora(a.inicio, fuso, idioma)}
            </DescricaoDialogo>
          </div>
        </div>
        <dl className="divide-y rounded-lg border px-3">
          {linha(t("agendamento.horario"), <span className="tabular-nums">{formatarFaixa(a.inicio, a.fim, fuso, idioma)}</span>)}
          {linha(t("agendamento.profissional"), a.profissionalNome)}
          {linha(
            t("agendamento.telefone"),
            a.cliente.telefone ? (
              <a href={`tel:${a.cliente.telefone}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                <PhoneIcon className="size-3.5" aria-hidden />
                {formatarTelefone(a.cliente.telefone)}
              </a>
            ) : (
              <span className="text-muted-foreground">{t("agendamento.semTelefone")}</span>
            ),
          )}
          {linha(t("agendamento.preco"), formatarCentavos(a.precoCentavos, idioma))}
          {linha(t("agendamento.origem"), a.origem === "bot" ? `🤖 ${t("agendamento.origemBot")}` : t("agendamento.origemPainel"))}
          {linha(t("agendamento.status"), <SeloStatus status={a.status} />)}
        </dl>
        {acoes.length || podeRemarcar(a.status) ? (
          <div className="grid gap-2">
            <span className="text-sm font-medium">{t("agendamento.mudarStatus")}</span>
            <div className="flex flex-wrap gap-2">
              {acoes.map((s) => (
                <Botao
                  key={s}
                  tamanho="pequeno"
                  variante={s === "cancelado" ? "destrutivo" : s === "faltou" ? "contorno" : "secundario"}
                  disabled={mudar.isPending}
                  onClick={() => mudar.mutate({ id: a.id, data: { status: s } }, { onSuccess: aoFechar })}
                >
                  {t(`acoesStatus.${s as "confirmado"}`)}
                </Botao>
              ))}
              {podeRemarcar(a.status) ? (
                <Botao tamanho="pequeno" variante="contorno" onClick={aoRemarcar}>
                  <CalendarClockIcon />
                  {t("agendamento.remarcar")}
                </Botao>
              ) : null}
            </div>
          </div>
        ) : null}
      </ConteudoDialogo>
    </Dialogo>
  );
}

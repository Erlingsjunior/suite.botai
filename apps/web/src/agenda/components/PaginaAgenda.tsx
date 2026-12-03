"use client";
import { useEffect, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { useListarItens, useListarProfissionais } from "@suite/cliente";
import { Link } from "@/tenant/i18n/navegacao";
import { useFusoDoNegocio } from "@/tenant/components/ProvedorSessao";
import { Botao } from "@/shared/ui/botao";
import { Caixinha, Selecao } from "@/shared/ui/campos";
import { Segmentos } from "@/shared/ui/segmentos";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";
import { dataLocal, instanteLocal } from "@/shared/utils/datas";
import { tituloDoPeriodo } from "@/shared/utils/formatos";
import { useAgendaStore } from "../store/agenda.store";
import { navegar, periodoDaVisao, type Visao } from "../utils/periodo";
import { useAgendaDoPeriodo } from "../hooks/useAgendaDoPeriodo";
import { useRemarcar } from "../hooks/useAcoesDaAgenda";
import { GradeDeHorarios } from "./GradeDeHorarios";
import { CalendarioMes } from "./CalendarioMes";
import { DialogoNovoAgendamento } from "./DialogoNovoAgendamento";
import { DialogoDetalhes } from "./DialogoDetalhes";
import { DialogoRemarcar } from "./DialogoRemarcar";

/** 📅 A agenda: dia, semana e mês, com filtro por profissional. */
export function PaginaAgenda() {
  const t = useTranslations("agenda");
  const idioma = useLocale();
  const fuso = useFusoDoNegocio();
  const mensagemDeErro = useMensagemDeErro();
  const s = useAgendaStore();
  const hoje = dataLocal(new Date(), fuso);
  const data = s.data || hoje;

  useEffect(() => {
    if (!useAgendaStore.getState().data) useAgendaStore.getState().irPara(dataLocal(new Date(), fuso));
  }, [fuso]);

  const periodo = useMemo(() => periodoDaVisao(s.visao, data, fuso), [s.visao, data, fuso]);
  const { agendamentos, bloqueios } = useAgendaDoPeriodo(periodo.de, periodo.ate, s.profissionalId, true);
  const profissionais = useListarProfissionais();
  const itens = useListarItens();
  const remarcarArrastando = useRemarcar();

  const listaProfissionais = profissionais.data ?? [];
  const visiveis = (agendamentos.data ?? []).filter(
    (a) => s.mostrarCancelados || (a.status !== "cancelado" && a.status !== "faltou"),
  );
  const bloqueiosVisiveis = (bloqueios.data ?? []).filter(
    (b) => !s.profissionalId || !b.profissionalId || b.profissionalId === s.profissionalId,
  );
  const idAberto = s.dialogo && s.dialogo.tipo !== "novo" ? s.dialogo.agendamentoId : undefined;
  const aberto = idAberto ? agendamentos.data?.find((a) => a.id === idAberto) : undefined;
  const semEquipe = profissionais.isSuccess && listaProfissionais.filter((p) => p.ativo).length === 0;

  const soltar = (id: string, dia: string, hora: string) => {
    const a = agendamentos.data?.find((x) => x.id === id);
    if (!a) return;
    const inicio = instanteLocal(dia, hora, fuso).toISOString();
    if (inicio === a.inicio) return;
    remarcarArrastando.mutate(
      { id, data: { inicio } },
      { onError: (e) => toast.error(mensagemDeErro(e)) },
    );
  };

  const opcoesVisao: { valor: Visao; rotulo: string }[] = [
    { valor: "dia", rotulo: t("dia") },
    { valor: "semana", rotulo: t("semana") },
    { valor: "mes", rotulo: t("mes") },
  ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Botao variante="contorno" tamanho="icone" aria-label={t("anterior")} onClick={() => s.irPara(navegar(s.visao, data, -1))}>
            <ChevronLeftIcon />
          </Botao>
          <Botao variante="contorno" tamanho="icone" aria-label={t("proximo")} onClick={() => s.irPara(navegar(s.visao, data, 1))}>
            <ChevronRightIcon />
          </Botao>
          <Botao variante="contorno" onClick={() => s.irPara(hoje)}>
            {t("hoje")}
          </Botao>
        </div>
        {/* Node e navegador formatam datas com espaços Unicode diferentes: o texto pode variar sem ser erro. */}
        <h1 className="min-w-0 px-1 text-lg font-semibold" aria-live="polite" suppressHydrationWarning>
          {tituloDoPeriodo(s.visao, periodo.dias, data, idioma)}
        </h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmentos rotulo={t("titulo")} valor={s.visao} opcoes={opcoesVisao} aoMudar={s.mudarVisao} />
          <Selecao
            aria-label={t("profissional")}
            className="w-auto min-w-44"
            value={s.profissionalId ?? ""}
            onChange={(e) => s.filtrarProfissional(e.target.value || null)}
          >
            <option value="">{t("todosProfissionais")}</option>
            {listaProfissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Selecao>
          <Botao onClick={() => s.abrir({ tipo: "novo", data, profissionalId: s.profissionalId ?? undefined })} disabled={semEquipe}>
            <PlusIcon />
            {t("novo")}
          </Botao>
        </div>
      </div>

      {semEquipe ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-card p-4 text-sm">
          <span>{t("semEquipe")}</span>
          <Botao comoFilho variante="contorno" tamanho="pequeno">
            <Link href="/equipe">{t("irParaEquipe")}</Link>
          </Botao>
        </div>
      ) : null}

      {s.visao === "mes" ? (
        <CalendarioMes
          dias={periodo.dias}
          mesAtual={data}
          agendamentos={visiveis}
          fuso={fuso}
          hoje={hoje}
          aoAbrir={(id) => s.abrir({ tipo: "detalhes", agendamentoId: id })}
          aoAbrirDia={(dia) => {
            s.irPara(dia);
            s.mudarVisao("dia");
          }}
        />
      ) : (
        <GradeDeHorarios
          dias={periodo.dias}
          agendamentos={visiveis}
          bloqueios={bloqueiosVisiveis}
          profissionais={listaProfissionais}
          fuso={fuso}
          hoje={hoje}
          aoAbrir={(id) => s.abrir({ tipo: "detalhes", agendamentoId: id })}
          aoCriar={(dia, hora) => !semEquipe && s.abrir({ tipo: "novo", data: dia, hora, profissionalId: s.profissionalId ?? undefined })}
          aoSoltar={soltar}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {t("legendaBot")} · {t("arrasteParaRemarcar")}
        </span>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <Caixinha checked={s.mostrarCancelados} onChange={s.alternarCancelados} />
          {t("mostrarCancelados")}
        </label>
      </div>

      {s.dialogo?.tipo === "novo" && itens.data && profissionais.data ? (
        <DialogoNovoAgendamento
          key={`${s.dialogo.data}-${s.dialogo.hora}`}
          aberto
          aoFechar={s.fechar}
          inicial={{ data: s.dialogo.data ?? data, hora: s.dialogo.hora, profissionalId: s.dialogo.profissionalId }}
          itens={itens.data}
          profissionais={profissionais.data}
          fuso={fuso}
        />
      ) : null}
      {s.dialogo?.tipo === "detalhes" && aberto ? (
        <DialogoDetalhes
          agendamento={aberto}
          fuso={fuso}
          aoFechar={s.fechar}
          aoRemarcar={() => s.abrir({ tipo: "remarcar", agendamentoId: aberto.id })}
        />
      ) : null}
      {s.dialogo?.tipo === "remarcar" && aberto ? (
        <DialogoRemarcar agendamento={aberto} profissionais={listaProfissionais} fuso={fuso} aoFechar={s.fechar} />
      ) : null}
    </div>
  );
}

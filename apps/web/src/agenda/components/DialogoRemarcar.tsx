"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Agendamento, HorarioLivre, Profissional } from "@suite/cliente/tipos";
import { Botao } from "@/shared/ui/botao";
import { Campo, Entrada, Selecao } from "@/shared/ui/campos";
import { ConteudoDialogo, DescricaoDialogo, Dialogo, TituloDialogo } from "@/shared/ui/dialogo";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";
import { dataLocal, instanteLocal } from "@/shared/utils/datas";
import { formatarDataHora } from "@/shared/utils/formatos";
import { sugestoesDoErro, useRemarcar } from "../hooks/useAcoesDaAgenda";
import { SeletorDeHorario, type Escolha } from "./SeletorDeHorario";
import { AlertaConflito } from "./AlertaConflito";

export function DialogoRemarcar({
  agendamento: a,
  profissionais,
  fuso,
  aoFechar,
}: {
  agendamento: Agendamento;
  profissionais: Profissional[];
  fuso: string;
  aoFechar: () => void;
}) {
  const t = useTranslations("agendamento");
  const tc = useTranslations("comum");
  const idioma = useLocale();
  const mensagemDeErro = useMensagemDeErro();
  const [data, setData] = useState(dataLocal(new Date(a.inicio), fuso));
  const [profissionalId, setProfissionalId] = useState(a.profissionalId);
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [horaManual, setHoraManual] = useState("");
  const [erro, setErro] = useState<{ mensagem: string; sugestoes: HorarioLivre[] } | null>(null);
  const remarcar = useRemarcar(aoFechar);
  const quemFaz = profissionais.filter((p) => p.ativo && p.itemIds.includes(a.itemId));

  const horario: Escolha =
    escolha ?? (horaManual ? { inicio: instanteLocal(data, horaManual, fuso).toISOString(), profissionalId } : null);

  return (
    <Dialogo open onOpenChange={(x) => !x && aoFechar()}>
      <ConteudoDialogo rotuloFechar={tc("fechar")}>
        <TituloDialogo>{t("remarcarTitulo")}</TituloDialogo>
        <DescricaoDialogo>
          {a.cliente.nome} · {a.itemNome} · {formatarDataHora(a.inicio, fuso, idioma)}
        </DescricaoDialogo>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!horario) return;
            setErro(null);
            remarcar.mutate(
              { id: a.id, data: { inicio: horario.inicio, profissionalId: horario.profissionalId } },
              { onError: (x) => setErro({ mensagem: mensagemDeErro(x), sugestoes: sugestoesDoErro(x) }) },
            );
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo={t("data")} htmlFor="data-remarcar">
              <Entrada
                id="data-remarcar"
                type="date"
                required
                value={data}
                onChange={(e) => {
                  setData(e.target.value);
                  setEscolha(null);
                }}
              />
            </Campo>
            <Campo rotulo={t("profissional")} htmlFor="profissional-remarcar">
              <Selecao
                id="profissional-remarcar"
                value={profissionalId}
                onChange={(e) => {
                  setProfissionalId(e.target.value);
                  setEscolha(null);
                }}
              >
                {quemFaz.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
          </div>
          <SeletorDeHorario
            itemId={a.itemId}
            data={data}
            profissionalId={profissionalId}
            ignorarAgendamentoId={a.id}
            fuso={fuso}
            profissionais={profissionais}
            escolha={escolha}
            aoEscolher={setEscolha}
            horaManual={horaManual}
            aoMudarHoraManual={setHoraManual}
          />
          {erro ? (
            <AlertaConflito
              mensagem={erro.mensagem}
              sugestoes={erro.sugestoes}
              fuso={fuso}
              aoEscolher={(s) => {
                setHoraManual("");
                setEscolha({ inicio: s.inicio, profissionalId: s.profissionalId });
                setErro(null);
              }}
            />
          ) : null}
          <div className="flex justify-end gap-2">
            <Botao type="button" variante="contorno" onClick={aoFechar}>
              {tc("cancelar")}
            </Botao>
            <Botao type="submit" disabled={!horario || remarcar.isPending}>
              {t("remarcar")}
            </Botao>
          </div>
        </form>
      </ConteudoDialogo>
    </Dialogo>
  );
}

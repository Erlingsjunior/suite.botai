"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { HorarioLivre, Item, Profissional } from "@suite/cliente/tipos";
import { Botao } from "@/shared/ui/botao";
import { Campo, Entrada, Selecao } from "@/shared/ui/campos";
import { ConteudoDialogo, DescricaoDialogo, Dialogo, TituloDialogo } from "@/shared/ui/dialogo";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";
import { instanteLocal } from "@/shared/utils/datas";
import { formatarCentavos } from "@/shared/utils/moeda";
import { sugestoesDoErro, useMarcarAgendamento } from "../hooks/useAcoesDaAgenda";
import { SeletorDeHorario, type Escolha } from "./SeletorDeHorario";
import { AlertaConflito } from "./AlertaConflito";

export function DialogoNovoAgendamento({
  aberto,
  aoFechar,
  inicial,
  itens,
  profissionais,
  fuso,
}: {
  aberto: boolean;
  aoFechar: () => void;
  inicial: { data: string; hora?: string; profissionalId?: string };
  itens: Item[];
  profissionais: Profissional[];
  fuso: string;
}) {
  const t = useTranslations("agendamento");
  const tc = useTranslations("comum");
  const mensagemDeErro = useMensagemDeErro();
  const ativos = itens.filter((i) => i.ativo);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [itemId, setItemId] = useState(ativos[0]?.id ?? "");
  const [profissionalId, setProfissionalId] = useState(inicial.profissionalId ?? "");
  const [data, setData] = useState(inicial.data);
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [horaManual, setHoraManual] = useState(inicial.hora ?? "");
  const [erro, setErro] = useState<{ mensagem: string; sugestoes: HorarioLivre[] } | null>(null);
  const marcar = useMarcarAgendamento(aoFechar);

  const quemFaz = profissionais.filter((p) => p.ativo && p.itemIds.includes(itemId));
  const profissionalValido = profissionalId && quemFaz.some((p) => p.id === profissionalId) ? profissionalId : "";
  const item = ativos.find((i) => i.id === itemId);

  const horario: Escolha =
    escolha ?? (horaManual && profissionalValido ? { inicio: instanteLocal(data, horaManual, fuso).toISOString(), profissionalId: profissionalValido } : null);

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!horario) return;
    setErro(null);
    marcar.mutate(
      {
        data: {
          cliente: { nome: nome.trim(), ...(telefone.trim() ? { telefone: telefone.trim() } : {}) },
          itemId,
          profissionalId: horario.profissionalId,
          inicio: horario.inicio,
        },
      },
      { onError: (x) => setErro({ mensagem: mensagemDeErro(x), sugestoes: sugestoesDoErro(x) }) },
    );
  };

  return (
    <Dialogo open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <ConteudoDialogo rotuloFechar={tc("fechar")} className="sm:max-w-xl">
        <TituloDialogo>{t("novoTitulo")}</TituloDialogo>
        <DescricaoDialogo className="sr-only">{t("novoTitulo")}</DescricaoDialogo>
        <form onSubmit={enviar} className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo={t("nomeCliente")} htmlFor="nome-cliente">
              <Entrada id="nome-cliente" required minLength={2} autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} />
            </Campo>
            <Campo rotulo={t("telefone")} htmlFor="telefone-cliente">
              <Entrada
                id="telefone-cliente"
                type="tel"
                inputMode="tel"
                placeholder="(11) 99999-0000"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </Campo>
            <Campo rotulo={t("servico")} htmlFor="servico">
              <Selecao
                id="servico"
                required
                value={itemId}
                onChange={(e) => {
                  setItemId(e.target.value);
                  setEscolha(null);
                }}
              >
                {ativos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome} · {tc("minutos", { n: i.duracaoMin })} · {formatarCentavos(i.precoCentavos)}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo={t("profissional")} htmlFor="profissional">
              <Selecao
                id="profissional"
                value={profissionalValido}
                onChange={(e) => {
                  setProfissionalId(e.target.value);
                  setEscolha(null);
                }}
              >
                <option value="">{t("qualquerProfissional")}</option>
                {quemFaz.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo={t("data")} htmlFor="data">
              <Entrada
                id="data"
                type="date"
                required
                value={data}
                onChange={(e) => {
                  setData(e.target.value);
                  setEscolha(null);
                }}
              />
            </Campo>
            {item ? (
              <div className="self-end pb-2 text-sm text-muted-foreground">
                {t("preco")}: <span className="font-medium text-foreground">{formatarCentavos(item.precoCentavos)}</span>
              </div>
            ) : null}
          </div>

          <SeletorDeHorario
            itemId={itemId}
            data={data}
            profissionalId={profissionalValido}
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
            <Botao type="submit" disabled={!horario || !nome.trim() || marcar.isPending}>
              {t("marcar")}
            </Botao>
          </div>
        </form>
      </ConteudoDialogo>
    </Dialogo>
  );
}

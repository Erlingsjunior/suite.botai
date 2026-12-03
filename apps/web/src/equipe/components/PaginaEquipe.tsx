"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarRangeIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useListarBloqueios, useListarExpedientes, useListarItens, useListarProfissionais } from "@suite/cliente";
import type { Item, Profissional } from "@suite/cliente/tipos";
import { useFusoDoNegocio } from "@/tenant/components/ProvedorSessao";
import { Botao } from "@/shared/ui/botao";
import { Caixinha, Campo, Entrada, Selecao } from "@/shared/ui/campos";
import { Cartao, CabecalhoCartao, ConteudoCartao, DescricaoCartao, Selo, TituloCartao } from "@/shared/ui/cartao";
import { dataLocal, instanteLocal, somarDias } from "@/shared/utils/datas";
import { formatarDataHora } from "@/shared/utils/formatos";
import { useApagarBloqueio, useCadastrarBloqueio, useCadastrarProfissional, useEditarProfissional } from "../hooks/useEquipe";
import { EditorExpediente } from "./EditorExpediente";

/** 🧑‍🔧 Equipe: profissionais, o que cada um faz, expediente e bloqueios. */
export function PaginaEquipe() {
  const t = useTranslations("equipe");
  const profissionais = useListarProfissionais();
  const itens = useListarItens();
  const [editandoExpediente, setEditandoExpediente] = useState<Profissional | null>(null);
  const servicos = (itens.data ?? []).filter((i) => i.ativo);

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-semibold">{t("titulo")}</h1>
        <p className="text-sm text-muted-foreground">{t("descricao")}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-3">
          {profissionais.data?.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">{t("semProfissionais")}</p>
          ) : null}
          {profissionais.data?.map((p) => (
            <CartaoProfissional key={p.id} profissional={p} servicos={servicos} aoEditarExpediente={() => setEditandoExpediente(p)} />
          ))}
        </div>
        <div className="grid content-start gap-6">
          <NovoProfissional servicos={servicos} />
        </div>
      </div>
      <Bloqueios profissionais={profissionais.data ?? []} />
      {editandoExpediente ? <EditorExpediente profissional={editandoExpediente} aoFechar={() => setEditandoExpediente(null)} /> : null}
    </div>
  );
}

function ResumoExpediente({ profissionalId }: { profissionalId: string }) {
  const t = useTranslations();
  const exp = useListarExpedientes({ id: profissionalId });
  if (!exp.data) return null;
  if (exp.data.length === 0) return <p className="text-sm text-amber-700 dark:text-amber-400">{t("equipe.semExpediente")}</p>;
  const porDia = [1, 2, 3, 4, 5, 6, 0]
    .map((d) => ({ d, faixas: exp.data.filter((f) => f.diaSemana === d) }))
    .filter((x) => x.faixas.length);
  return (
    <ul className="flex flex-wrap gap-1.5 text-xs">
      {porDia.map(({ d, faixas }) => (
        <li key={d} className="rounded-md bg-muted px-2 py-1 tabular-nums">
          <span className="font-medium">{t(`dias.${d as 0}`).slice(0, 3)}</span> {faixas.map((f) => `${f.inicio}–${f.fim}`).join(", ")}
        </li>
      ))}
    </ul>
  );
}

function CartaoProfissional({
  profissional: p,
  servicos,
  aoEditarExpediente,
}: {
  profissional: Profissional;
  servicos: Item[];
  aoEditarExpediente: () => void;
}) {
  const t = useTranslations();
  const editar = useEditarProfissional();
  const alternarServico = (itemId: string, marcado: boolean) =>
    editar.mutate({ id: p.id, data: { itemIds: marcado ? [...p.itemIds, itemId] : p.itemIds.filter((i) => i !== itemId) } });

  return (
    <Cartao className={p.ativo ? "" : "opacity-60"}>
      <ConteudoCartao className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="color"
            aria-label={t("equipe.cor")}
            className="size-8 cursor-pointer rounded-md border bg-transparent"
            defaultValue={p.cor}
            onBlur={(e) => e.target.value !== p.cor && editar.mutate({ id: p.id, data: { cor: e.target.value } })}
          />
          <h2 className="font-semibold">{p.nome}</h2>
          <Selo className={p.ativo ? "border-emerald-300 text-emerald-800 dark:text-emerald-300" : ""}>
            {p.ativo ? t("comum.ativo") : t("comum.inativo")}
          </Selo>
          <div className="ml-auto flex gap-2">
            <Botao variante="contorno" tamanho="pequeno" onClick={aoEditarExpediente}>
              <CalendarRangeIcon />
              {t("equipe.expediente")}
            </Botao>
            <Botao variante="fantasma" tamanho="pequeno" onClick={() => editar.mutate({ id: p.id, data: { ativo: !p.ativo } })}>
              {p.ativo ? t("equipe.desativar") : t("equipe.ativar")}
            </Botao>
          </div>
        </div>
        <ResumoExpediente profissionalId={p.id} />
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 text-xs font-medium text-muted-foreground">{t("equipe.servicosQueFaz")}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {servicos.map((s) => (
              <label key={s.id} className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                <Caixinha checked={p.itemIds.includes(s.id)} onChange={(e) => alternarServico(s.id, e.target.checked)} disabled={editar.isPending} />
                {s.nome}
              </label>
            ))}
          </div>
        </fieldset>
      </ConteudoCartao>
    </Cartao>
  );
}

function NovoProfissional({ servicos }: { servicos: Item[] }) {
  const t = useTranslations("equipe");
  const [nome, setNome] = useState("");
  const [cor, setCor] = useState("#0e7490");
  const [itemIds, setItemIds] = useState<string[]>([]);
  const criar = useCadastrarProfissional();
  return (
    <Cartao>
      <CabecalhoCartao>
        <TituloCartao>{t("novoProfissional")}</TituloCartao>
      </CabecalhoCartao>
      <ConteudoCartao>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            criar.mutate(
              { data: { nome: nome.trim(), cor, itemIds: itemIds.length ? itemIds : servicos.map((s) => s.id) } },
              {
                onSuccess: () => {
                  setNome("");
                  setItemIds([]);
                },
              },
            );
          }}
        >
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Campo rotulo={t("nome")} htmlFor="novo-nome">
              <Entrada id="novo-nome" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} />
            </Campo>
            <input type="color" aria-label={t("cor")} className="h-9 w-10 cursor-pointer rounded-md border bg-transparent" value={cor} onChange={(e) => setCor(e.target.value)} />
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1 text-sm font-medium">{t("servicosQueFaz")}</legend>
            {servicos.map((s) => (
              <label key={s.id} className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <Caixinha
                  checked={itemIds.length === 0 || itemIds.includes(s.id)}
                  onChange={(e) => {
                    const base = itemIds.length === 0 ? servicos.map((x) => x.id) : itemIds;
                    setItemIds(e.target.checked ? [...base, s.id] : base.filter((i) => i !== s.id));
                  }}
                />
                {s.nome}
              </label>
            ))}
          </fieldset>
          <Botao type="submit" disabled={criar.isPending || nome.trim().length < 2}>
            <PlusIcon />
            {t("novoProfissional")}
          </Botao>
        </form>
      </ConteudoCartao>
    </Cartao>
  );
}

function Bloqueios({ profissionais }: { profissionais: Profissional[] }) {
  const t = useTranslations();
  const idioma = useLocale();
  const fuso = useFusoDoNegocio();
  const hoje = dataLocal(new Date(), fuso);
  const [de] = useState(() => instanteLocal(hoje, "00:00", fuso).toISOString());
  const [ate] = useState(() => instanteLocal(somarDias(hoje, 60), "00:00", fuso).toISOString());
  const lista = useListarBloqueios({ params: { de, ate } });
  const criar = useCadastrarBloqueio();
  const remover = useApagarBloqueio();
  const [para, setPara] = useState("");
  const [inicio, setInicio] = useState(`${hoje}T12:00`);
  const [fim, setFim] = useState(`${hoje}T13:00`);
  const [motivo, setMotivo] = useState("");
  const nome = (id: string | null) => (id ? (profissionais.find((p) => p.id === id)?.nome ?? "") : t("equipe.todaEquipe"));
  const paraInstante = (v: string) => instanteLocal(v.slice(0, 10), v.slice(11, 16), fuso).toISOString();

  return (
    <Cartao>
      <CabecalhoCartao>
        <TituloCartao>{t("equipe.bloqueios")}</TituloCartao>
        <DescricaoCartao>{t("equipe.bloqueiosAjuda")}</DescricaoCartao>
      </CabecalhoCartao>
      <ConteudoCartao className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <ul className="grid content-start gap-2">
          {lista.data?.length === 0 ? <li className="text-sm text-muted-foreground">{t("equipe.semBloqueios")}</li> : null}
          {lista.data?.map((b) => (
            <li key={b.id} className="listras-bloqueio flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <span className="font-medium">{b.motivo}</span>
              <span className="text-muted-foreground">· {nome(b.profissionalId)}</span>
              <span className="tabular-nums text-muted-foreground">
                · {formatarDataHora(b.inicio, fuso, idioma)} → {formatarDataHora(b.fim, fuso, idioma)}
              </span>
              <Botao
                className="ml-auto"
                variante="fantasma"
                tamanho="icone"
                aria-label={t("comum.remover")}
                onClick={() => remover.mutate({ id: b.id })}
              >
                <Trash2Icon />
              </Botao>
            </li>
          ))}
        </ul>
        <form
          className="grid gap-3 rounded-lg border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            criar.mutate(
              { data: { profissionalId: para || null, inicio: paraInstante(inicio), fim: paraInstante(fim), motivo: motivo.trim() } },
              { onSuccess: () => setMotivo("") },
            );
          }}
        >
          <span className="text-sm font-medium">{t("equipe.novoBloqueio")}</span>
          <Campo rotulo={t("equipe.paraQuem")} htmlFor="bloqueio-para">
            <Selecao id="bloqueio-para" value={para} onChange={(e) => setPara(e.target.value)}>
              <option value="">{t("equipe.todaEquipe")}</option>
              {profissionais.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo={t("equipe.inicio")} htmlFor="bloqueio-inicio">
              <Entrada id="bloqueio-inicio" type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </Campo>
            <Campo rotulo={t("equipe.fim")} htmlFor="bloqueio-fim">
              <Entrada id="bloqueio-fim" type="datetime-local" required value={fim} onChange={(e) => setFim(e.target.value)} />
            </Campo>
          </div>
          <Campo rotulo={t("equipe.motivo")} htmlFor="bloqueio-motivo">
            <Entrada id="bloqueio-motivo" required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </Campo>
          <Botao type="submit" variante="secundario" disabled={criar.isPending || !motivo.trim() || fim <= inicio}>
            <PlusIcon />
            {t("equipe.novoBloqueio")}
          </Botao>
        </form>
      </ConteudoCartao>
    </Cartao>
  );
}

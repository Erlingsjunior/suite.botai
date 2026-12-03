"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PlusIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAtualizarItem, useCriarItem, useListarItens } from "@suite/cliente";
import type { Item } from "@suite/cliente/tipos";
import { Botao } from "@/shared/ui/botao";
import { Campo, Entrada } from "@/shared/ui/campos";
import { Cartao, CabecalhoCartao, ConteudoCartao, TituloCartao } from "@/shared/ui/cartao";
import { invalidarPorUrl } from "@/shared/lib/consultas";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";
import { formatarCentavos, textoParaCentavos } from "@/shared/utils/moeda";

function useAoTerminar(sucesso: string) {
  const qc = useQueryClient();
  const mensagemDeErro = useMensagemDeErro();
  return {
    onSuccess: () => toast.success(sucesso),
    onError: (e: unknown) => toast.error(mensagemDeErro(e)),
    onSettled: () => invalidarPorUrl(qc, "/api/v1/itens", "/api/v1/horarios-livres"),
  };
}

/** 🏷️ Serviços que a agenda oferece (fase 1: só serviços com duração e preço). */
export function PaginaServicos() {
  const t = useTranslations("catalogo");
  const itens = useListarItens();
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-semibold">{t("titulo")}</h1>
        <p className="text-sm text-muted-foreground">{t("descricao")}</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="grid content-start gap-2">
          {itens.data?.length === 0 ? <p className="text-sm text-muted-foreground">{t("semServicos")}</p> : null}
          {itens.data?.map((i) => <LinhaServico key={`${i.id}-${i.precoCentavos}-${i.duracaoMin}-${i.nome}`} item={i} />)}
        </div>
        <NovoServico />
      </div>
    </div>
  );
}

function LinhaServico({ item }: { item: Item }) {
  const t = useTranslations();
  const idioma = useLocale();
  const atualizar = useAtualizarItem({ mutation: useAoTerminar(t("catalogo.atualizado")) });
  const [nome, setNome] = useState(item.nome);
  const [preco, setPreco] = useState((item.precoCentavos / 100).toFixed(2).replace(".", ","));
  const [duracao, setDuracao] = useState(String(item.duracaoMin));
  const centavos = textoParaCentavos(preco);
  const mudou = nome !== item.nome || centavos !== item.precoCentavos || Number(duracao) !== item.duracaoMin;

  return (
    <Cartao className={item.ativo ? "" : "opacity-60"}>
      <form
        className="grid items-end gap-3 p-4 sm:grid-cols-[1fr_8rem_7rem_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          if (centavos === null) return;
          atualizar.mutate({ id: item.id, data: { nome: nome.trim(), precoCentavos: centavos, duracaoMin: Number(duracao) } });
        }}
      >
        <Campo rotulo={t("catalogo.nome")} htmlFor={`nome-${item.id}`}>
          <Entrada id={`nome-${item.id}`} required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} />
        </Campo>
        <Campo rotulo={t("catalogo.preco")} htmlFor={`preco-${item.id}`}>
          <Entrada id={`preco-${item.id}`} inputMode="decimal" required value={preco} onChange={(e) => setPreco(e.target.value)} aria-invalid={centavos === null} />
        </Campo>
        <Campo rotulo={t("catalogo.duracao")} htmlFor={`duracao-${item.id}`}>
          <Entrada id={`duracao-${item.id}`} type="number" min={5} max={720} step={5} required value={duracao} onChange={(e) => setDuracao(e.target.value)} />
        </Campo>
        <div className="flex gap-2">
          <Botao type="submit" disabled={!mudou || centavos === null || atualizar.isPending}>
            {t("comum.salvar")}
          </Botao>
          <Botao type="button" variante="fantasma" onClick={() => atualizar.mutate({ id: item.id, data: { ativo: !item.ativo } })}>
            {item.ativo ? t("catalogo.desativar") : t("catalogo.ativar")}
          </Botao>
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-4">
          {formatarCentavos(item.precoCentavos, idioma)} · {t("comum.minutos", { n: item.duracaoMin })}
        </p>
      </form>
    </Cartao>
  );
}

function NovoServico() {
  const t = useTranslations("catalogo");
  const criar = useCriarItem({ mutation: useAoTerminar(t("criado")) });
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const [duracao, setDuracao] = useState("30");
  const centavos = textoParaCentavos(preco);
  return (
    <Cartao className="self-start">
      <CabecalhoCartao>
        <TituloCartao>{t("novoServico")}</TituloCartao>
      </CabecalhoCartao>
      <ConteudoCartao>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (centavos === null) return;
            criar.mutate(
              { data: { nome: nome.trim(), precoCentavos: centavos, duracaoMin: Number(duracao) } },
              {
                onSuccess: () => {
                  setNome("");
                  setPreco("");
                },
              },
            );
          }}
        >
          <Campo rotulo={t("nome")} htmlFor="novo-servico-nome">
            <Entrada id="novo-servico-nome" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} />
          </Campo>
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo={t("preco")} htmlFor="novo-servico-preco">
              <Entrada id="novo-servico-preco" inputMode="decimal" placeholder="45,00" required value={preco} onChange={(e) => setPreco(e.target.value)} />
            </Campo>
            <Campo rotulo={t("duracao")} htmlFor="novo-servico-duracao">
              <Entrada id="novo-servico-duracao" type="number" min={5} max={720} step={5} required value={duracao} onChange={(e) => setDuracao(e.target.value)} />
            </Campo>
          </div>
          <Botao type="submit" disabled={criar.isPending || centavos === null || nome.trim().length < 2}>
            <PlusIcon />
            {t("novoServico")}
          </Botao>
        </form>
      </ConteudoCartao>
    </Cartao>
  );
}

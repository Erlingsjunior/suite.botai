"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useListarExpedientes } from "@suite/cliente";
import type { Expediente, Profissional } from "@suite/cliente/tipos";
import { Botao } from "@/shared/ui/botao";
import { Entrada } from "@/shared/ui/campos";
import { ConteudoDialogo, DescricaoDialogo, Dialogo, TituloDialogo } from "@/shared/ui/dialogo";
import { validarFaixas } from "../utils/faixas";
import { useGravarExpediente } from "../hooks/useEquipe";

const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0];

/** Semana do profissional: faixas por dia (dia sem faixa = folga). */
export function EditorExpediente({ profissional, aoFechar }: { profissional: Profissional; aoFechar: () => void }) {
  const t = useTranslations();
  const atual = useListarExpedientes({ id: profissional.id });
  return (
    <Dialogo open onOpenChange={(x) => !x && aoFechar()}>
      <ConteudoDialogo rotuloFechar={t("comum.fechar")} className="sm:max-w-xl">
        <TituloDialogo>{t("equipe.expedienteDe", { nome: profissional.nome })}</TituloDialogo>
        <DescricaoDialogo>{t("equipe.expedienteAjuda")}</DescricaoDialogo>
        {atual.data ? (
          <Formulario profissionalId={profissional.id} inicial={atual.data} aoFechar={aoFechar} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("comum.carregando")}</p>
        )}
      </ConteudoDialogo>
    </Dialogo>
  );
}

function Formulario({ profissionalId, inicial, aoFechar }: { profissionalId: string; inicial: Expediente[]; aoFechar: () => void }) {
  const t = useTranslations();
  const [faixas, setFaixas] = useState<Expediente[]>(inicial);
  const salvar = useGravarExpediente();
  const problema = validarFaixas(faixas);

  const mudar = (indice: number, campo: "inicio" | "fim", valor: string) =>
    setFaixas((fs) => fs.map((f, i) => (i === indice ? { ...f, [campo]: valor } : f)));

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (problema) return;
        salvar.mutate({ id: profissionalId, data: { expedientes: faixas } }, { onSuccess: aoFechar });
      }}
    >
      <div className="divide-y rounded-lg border">
        {ORDEM_DIAS.map((dia) => {
          const doDia = faixas.map((f, i) => ({ f, i })).filter(({ f }) => f.diaSemana === dia);
          return (
            <div key={dia} className="grid grid-cols-[6.5rem_1fr] items-start gap-2 px-3 py-2">
              <span className="pt-1.5 text-sm font-medium">{t(`dias.${dia as 0}`)}</span>
              <div className="grid gap-1.5">
                {doDia.length === 0 ? <span className="pt-1.5 text-sm text-muted-foreground">{t("equipe.folga")}</span> : null}
                {doDia.map(({ f, i }) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <Entrada
                      type="time"
                      aria-label={`${t(`dias.${dia as 0}`)} ${t("equipe.inicio")}`}
                      className="w-28"
                      value={f.inicio}
                      required
                      onChange={(e) => mudar(i, "inicio", e.target.value)}
                    />
                    <span className="text-muted-foreground">–</span>
                    <Entrada
                      type="time"
                      aria-label={`${t(`dias.${dia as 0}`)} ${t("equipe.fim")}`}
                      className="w-28"
                      value={f.fim === "24:00" ? "23:59" : f.fim}
                      required
                      onChange={(e) => mudar(i, "fim", e.target.value)}
                    />
                    <Botao
                      type="button"
                      variante="fantasma"
                      tamanho="icone"
                      aria-label={t("comum.remover")}
                      onClick={() => setFaixas((fs) => fs.filter((_, j) => j !== i))}
                    >
                      <Trash2Icon />
                    </Botao>
                  </div>
                ))}
                <button
                  type="button"
                  className="inline-flex w-fit items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
                  onClick={() => {
                    const ultima = doDia.at(-1)?.f;
                    setFaixas((fs) => [
                      ...fs,
                      ultima ? { diaSemana: dia, inicio: ultima.fim, fim: "18:00" } : { diaSemana: dia, inicio: "09:00", fim: "18:00" },
                    ]);
                  }}
                >
                  <PlusIcon className="size-3" />
                  {t("equipe.adicionarFaixa")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {problema ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`equipe.faixa.${problema}`)}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Botao type="button" variante="contorno" onClick={aoFechar}>
          {t("comum.cancelar")}
        </Botao>
        <Botao type="submit" disabled={Boolean(problema) || salvar.isPending}>
          {t("comum.salvar")}
        </Botao>
      </div>
    </form>
  );
}

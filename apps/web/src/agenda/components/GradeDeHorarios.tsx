"use client";
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Agendamento, Bloqueio, Profissional } from "@suite/cliente/tipos";
import { cn } from "@/shared/utils/classes";
import { dataLocal, limitesDoDia, minutosNoDia, minutosParaHora } from "@/shared/utils/datas";
import { formatarDia } from "@/shared/utils/formatos";
import { distribuirEmColunas, encaixarNaGrade } from "../utils/colunas";
import { podeRemarcar } from "../server/regras";
import { CardAgendamento } from "./CardAgendamento";

const PX_POR_MIN = 1.25;
const INICIO_PADRAO = 7 * 60;
const FIM_PADRAO = 21 * 60;

type Props = {
  dias: string[];
  agendamentos: Agendamento[];
  bloqueios: Bloqueio[];
  profissionais: Profissional[];
  fuso: string;
  hoje: string;
  aoAbrir: (id: string) => void;
  aoCriar: (data: string, hora: string) => void;
  aoSoltar: (agendamentoId: string, data: string, hora: string) => void;
};

/** Faixa de minutos [inicio, fim) de um intervalo dentro de um dia (cortando o que passa). */
function faixaNoDia(inicioIso: string, fimIso: string, dia: string, fuso: string) {
  const { inicio, fim } = limitesDoDia(dia, fuso);
  const i = new Date(Math.max(Date.parse(inicioIso), inicio.getTime()));
  const f = new Date(Math.min(Date.parse(fimIso), fim.getTime()));
  if (f <= i) return null;
  const ini = minutosNoDia(i, fuso);
  const fimMin = f.getTime() === fim.getTime() ? 24 * 60 : minutosNoDia(f, fuso);
  return { inicioMin: ini, fimMin: Math.max(fimMin, ini + 5) };
}

/** Grade de horários do dia ou da semana, com um card por cliente. Clique num espaço vazio marca; arraste um card para remarcar. */
export function GradeDeHorarios({ dias, agendamentos, bloqueios, profissionais, fuso, hoje, aoAbrir, aoCriar, aoSoltar }: Props) {
  const idioma = useLocale();
  const t = useTranslations("agenda");
  const [agora, setAgora] = useState<Date | null>(null);
  const [alvo, setAlvo] = useState<string | null>(null);
  useEffect(() => {
    setAgora(new Date());
    const id = setInterval(() => setAgora(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const porDia = useMemo(() => {
    const mapa = new Map<string, { a: Agendamento; inicioMin: number; fimMin: number }[]>();
    for (const dia of dias) mapa.set(dia, []);
    for (const a of agendamentos) {
      for (const dia of dias) {
        const f = faixaNoDia(a.inicio, a.fim, dia, fuso);
        if (f) mapa.get(dia)!.push({ a, ...f });
      }
    }
    return mapa;
  }, [agendamentos, dias, fuso]);

  const [inicioGrade, fimGrade] = useMemo(() => {
    let ini = INICIO_PADRAO;
    let fim = FIM_PADRAO;
    for (const lista of porDia.values())
      for (const x of lista) {
        ini = Math.min(ini, Math.floor(x.inicioMin / 60) * 60);
        fim = Math.max(fim, Math.ceil(x.fimMin / 60) * 60);
      }
    return [ini, Math.min(fim, 24 * 60)];
  }, [porDia]);

  const horas = Array.from({ length: (fimGrade - inicioGrade) / 60 }, (_, i) => inicioGrade + i * 60);
  const altura = (fimGrade - inicioGrade) * PX_POR_MIN;
  const nomeDe = (id: string | null) => profissionais.find((p) => p.id === id)?.nome;
  const minutoDoEvento = (e: React.MouseEvent<HTMLDivElement> | React.DragEvent<HTMLDivElement>) => {
    const caixa = e.currentTarget.getBoundingClientRect();
    return Math.min(fimGrade - 15, encaixarNaGrade(inicioGrade + (e.clientY - caixa.top) / PX_POR_MIN));
  };

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <div
        className="grid min-w-full"
        style={{ gridTemplateColumns: `3.5rem repeat(${dias.length}, minmax(${dias.length > 1 ? "8.5rem" : "12rem"}, 1fr))` }}
      >
        {/* Cabeçalho dos dias */}
        <div className="sticky top-0 z-20 border-b bg-card" />
        {dias.map((dia) => (
          <div
            key={dia}
            className={cn("sticky top-0 z-20 border-b border-l bg-card px-2 py-2 text-center text-sm", dia === hoje && "text-primary")}
          >
            <span className="font-medium capitalize">{formatarDia(dia, idioma, { weekday: "short" })}</span>{" "}
            <span className={cn("tabular-nums", dia === hoje && "rounded-full bg-primary px-1.5 text-primary-foreground")}>
              {formatarDia(dia, idioma, { day: "2-digit" })}
            </span>
          </div>
        ))}

        {/* Coluna das horas */}
        <div className="relative" style={{ height: altura }}>
          {horas.map((m) => (
            <div
              key={m}
              className="absolute right-1.5 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground"
              style={{ top: (m - inicioGrade) * PX_POR_MIN }}
            >
              {m === inicioGrade ? "" : minutosParaHora(m)}
            </div>
          ))}
        </div>

        {/* Um dia por coluna */}
        {dias.map((dia) => {
          const lista = porDia.get(dia) ?? [];
          const posicoes = new Map(
            distribuirEmColunas(lista.map((x) => ({ id: x.a.id, inicioMin: x.inicioMin, fimMin: x.fimMin }))).map((p) => [p.id, p]),
          );
          const bloqueiosDoDia = bloqueios
            .map((b) => ({ b, f: faixaNoDia(b.inicio, b.fim, dia, fuso) }))
            .filter((x): x is { b: Bloqueio; f: { inicioMin: number; fimMin: number } } => x.f !== null);
          const minutoAgora = agora && dataLocal(agora, fuso) === dia ? minutosNoDia(agora, fuso) : null;

          return (
            <div
              key={dia}
              data-dia={dia}
              className={cn("relative border-l", alvo === dia && "bg-accent/40")}
              style={{ height: altura }}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                aoCriar(dia, minutosParaHora(minutoDoEvento(e)));
              }}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes("text/agendamento")) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setAlvo(dia);
              }}
              onDragLeave={() => setAlvo(null)}
              onDrop={(e) => {
                e.preventDefault();
                setAlvo(null);
                const id = e.dataTransfer.getData("text/agendamento");
                if (id) aoSoltar(id, dia, minutosParaHora(minutoDoEvento(e)));
              }}
            >
              {horas.map((m) => (
                <div
                  key={m}
                  className="pointer-events-none absolute inset-x-0 border-t border-border/70"
                  style={{ top: (m - inicioGrade) * PX_POR_MIN }}
                />
              ))}

              {bloqueiosDoDia.map(({ b, f }) => (
                <div
                  key={b.id}
                  className="listras-bloqueio pointer-events-none absolute inset-x-0 z-0 overflow-hidden border-y border-dashed border-bloqueio/40 px-1.5 py-0.5 text-[11px] text-muted-foreground"
                  style={{ top: (Math.max(f.inicioMin, inicioGrade) - inicioGrade) * PX_POR_MIN, height: (Math.min(f.fimMin, fimGrade) - Math.max(f.inicioMin, inicioGrade)) * PX_POR_MIN }}
                  title={b.motivo}
                >
                  <span className="font-medium">{t("bloqueado")}</span>
                  {b.profissionalId ? ` · ${nomeDe(b.profissionalId) ?? ""}` : ""} · {b.motivo}
                </div>
              ))}

              {lista.map(({ a, inicioMin, fimMin }) => {
                const p = posicoes.get(a.id)!;
                const largura = 100 / p.totalColunas;
                const altura = Math.max((fimMin - inicioMin) * PX_POR_MIN - 2, 22);
                return (
                  <CardAgendamento
                    key={`${a.id}-${dia}`}
                    agendamento={a}
                    fuso={fuso}
                    compacto={altura < 64}
                    arrastavel={podeRemarcar(a.status)}
                    aoAbrir={() => aoAbrir(a.id)}
                    className="absolute z-10"
                    style={{
                      top: (inicioMin - inicioGrade) * PX_POR_MIN + 1,
                      height: altura,
                      left: `calc(${p.coluna * largura}% + 2px)`,
                      width: `calc(${largura}% - 4px)`,
                    }}
                  />
                );
              })}

              {minutoAgora !== null && minutoAgora >= inicioGrade && minutoAgora <= fimGrade ? (
                <div
                  className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-destructive"
                  style={{ top: (minutoAgora - inicioGrade) * PX_POR_MIN }}
                  aria-hidden
                >
                  <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-destructive" />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

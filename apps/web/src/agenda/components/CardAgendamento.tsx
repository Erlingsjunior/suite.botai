"use client";
import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PhoneIcon } from "lucide-react";
import type { Agendamento } from "@suite/cliente/tipos";
import { cn } from "@/shared/utils/classes";
import { formatarFaixa } from "@/shared/utils/formatos";
import { formatarTelefone } from "@/shared/utils/telefone";

const CORES_STATUS: Record<Agendamento["status"], string> = {
  marcado: "bg-secondary text-secondary-foreground",
  confirmado: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
  chegou: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  atendido: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
  faltou: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100",
  cancelado: "bg-muted text-muted-foreground",
};

export function SeloStatus({ status, className }: { status: Agendamento["status"]; className?: string }) {
  const t = useTranslations("status");
  return (
    <span className={cn("inline-flex rounded-full px-1.5 py-px text-[11px] font-medium leading-4", CORES_STATUS[status], className)}>
      {t(status)}
    </span>
  );
}

/**
 * Card de um cliente agendado: nome, serviço, profissional, horário e telefone (um toque para ligar).
 * 🤖 quando foi o chatbot que marcou.
 */
export function CardAgendamento({
  agendamento: a,
  fuso,
  compacto = false,
  aoAbrir,
  arrastavel = false,
  className,
  style,
}: {
  agendamento: Agendamento;
  fuso: string;
  compacto?: boolean;
  aoAbrir?: () => void;
  arrastavel?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const t = useTranslations("agenda");
  const idioma = useLocale();
  const encerrado = a.status === "cancelado" || a.status === "faltou";
  const cor = a.profissionalCor ?? "var(--primary)";
  const telefone = formatarTelefone(a.cliente.telefone);

  return (
    <div
      role="button"
      tabIndex={0}
      draggable={arrastavel}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/agendamento", a.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={aoAbrir}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          aoAbrir?.();
        }
      }}
      data-agendamento={a.id}
      aria-label={`${a.cliente.nome}, ${a.itemNome}, ${a.profissionalNome}, ${formatarFaixa(a.inicio, a.fim, fuso, idioma)}`}
      style={{ ...style, borderLeftColor: cor, backgroundColor: `color-mix(in srgb, ${cor} 12%, var(--card))` }}
      className={cn(
        "group relative overflow-hidden rounded-md border border-l-4 text-left shadow-xs outline-none transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
        compacto ? "px-1.5 py-0.5 text-xs" : "px-2 py-1 text-xs",
        arrastavel && "active:cursor-grabbing",
        encerrado && "opacity-55",
        className,
      )}
    >
      <div className="flex items-center gap-1 font-semibold leading-tight">
        {a.origem === "bot" ? (
          <span title={t("origemBot")} aria-label={t("origemBot")}>
            🤖
          </span>
        ) : null}
        <span className={cn("truncate", encerrado && "line-through")}>{a.cliente.nome}</span>
      </div>
      {compacto ? (
        <div className="truncate text-muted-foreground">
          {formatarFaixa(a.inicio, a.fim, fuso, idioma).split("–")[0]} · {a.itemNome}
        </div>
      ) : (
        <>
          <div className="truncate text-muted-foreground">
            {a.itemNome} · {a.profissionalNome}
          </div>
          <div className="truncate tabular-nums text-muted-foreground">{formatarFaixa(a.inicio, a.fim, fuso, idioma)}</div>
          {telefone ? (
            <a
              href={`tel:${a.cliente.telefone}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex max-w-full items-center gap-1 truncate text-foreground/80 underline-offset-2 hover:underline"
            >
              <PhoneIcon className="size-3 shrink-0" aria-hidden />
              {telefone}
            </a>
          ) : null}
          <SeloStatus status={a.status} className="mt-0.5" />
        </>
      )}
    </div>
  );
}

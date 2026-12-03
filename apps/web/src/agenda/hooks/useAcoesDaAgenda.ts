"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useCriarAgendamento, useMudarStatusAgendamento, useRemarcarAgendamento, ErroApi } from "@suite/cliente";
import type { Erro } from "@suite/cliente/tipos";
import { invalidarPorUrl } from "@/shared/lib/consultas";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";

const URLS_DA_AGENDA = ["/api/v1/agendamentos", "/api/v1/horarios-livres"];

/** Sugestões de horário que vêm no 409 (horário ocupado). */
export function sugestoesDoErro(erro: unknown): NonNullable<Erro["sugestoes"]> {
  if (erro instanceof ErroApi && erro.status === 409) return ((erro.corpo as Erro).sugestoes ?? []) as NonNullable<Erro["sugestoes"]>;
  return [];
}

export function useMarcarAgendamento(aoMarcar?: () => void) {
  const qc = useQueryClient();
  const t = useTranslations("agendamento");
  return useCriarAgendamento({
    mutation: {
      onSuccess: () => {
        toast.success(t("marcado"));
        aoMarcar?.();
      },
      onSettled: () => invalidarPorUrl(qc, ...URLS_DA_AGENDA),
    },
  });
}

export function useRemarcar(aoRemarcar?: () => void) {
  const qc = useQueryClient();
  const t = useTranslations("agendamento");
  return useRemarcarAgendamento({
    mutation: {
      onSuccess: () => {
        toast.success(t("remarcado"));
        aoRemarcar?.();
      },
      onSettled: () => invalidarPorUrl(qc, ...URLS_DA_AGENDA),
    },
  });
}

export function useMudarStatus() {
  const qc = useQueryClient();
  const t = useTranslations();
  const mensagemDeErro = useMensagemDeErro();
  return useMudarStatusAgendamento({
    mutation: {
      onSuccess: (a) => toast.success(t("agendamento.statusAlterado", { status: t(`status.${a.status}`) })),
      onError: (e) => toast.error(mensagemDeErro(e)),
      onSettled: () => invalidarPorUrl(qc, ...URLS_DA_AGENDA),
    },
  });
}

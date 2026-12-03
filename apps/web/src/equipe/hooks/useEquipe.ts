"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  useAtualizarProfissional,
  useCriarBloqueio,
  useCriarProfissional,
  useRemoverBloqueio,
  useSalvarExpedientes,
} from "@suite/cliente";
import { invalidarPorUrl } from "@/shared/lib/consultas";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";

/** Mutações da equipe com o mesmo comportamento: avisa, mostra erro traduzido e atualiza a agenda. */
function useAoTerminar(sucesso?: string) {
  const qc = useQueryClient();
  const mensagemDeErro = useMensagemDeErro();
  return {
    onSuccess: () => {
      if (sucesso) toast.success(sucesso);
    },
    onError: (e: unknown) => toast.error(mensagemDeErro(e)),
    onSettled: () => invalidarPorUrl(qc, "/api/v1/profissionais", "/api/v1/bloqueios", "/api/v1/horarios-livres", "/api/v1/agendamentos"),
  };
}

export function useCadastrarProfissional() {
  const t = useTranslations("equipe");
  return useCriarProfissional({ mutation: useAoTerminar(t("criado")) });
}
export function useEditarProfissional() {
  const t = useTranslations("comum");
  return useAtualizarProfissional({ mutation: useAoTerminar(t("salvo")) });
}
export function useGravarExpediente() {
  const t = useTranslations("equipe");
  return useSalvarExpedientes({ mutation: useAoTerminar(t("expedienteSalvo")) });
}
export function useCadastrarBloqueio() {
  const t = useTranslations("equipe");
  return useCriarBloqueio({ mutation: useAoTerminar(t("bloqueioCriado")) });
}
export function useApagarBloqueio() {
  const t = useTranslations("equipe");
  return useRemoverBloqueio({ mutation: useAoTerminar(t("bloqueioRemovido")) });
}

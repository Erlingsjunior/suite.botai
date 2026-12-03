"use client";
import { keepPreviousData } from "@tanstack/react-query";
import { useListarAgendamentos, useListarBloqueios } from "@suite/cliente";

/** Agendamentos e bloqueios do período que a tela mostra. */
export function useAgendaDoPeriodo(de: Date, ate: Date, profissionalId: string | null, ativo: boolean) {
  const params = { de: de.toISOString(), ate: ate.toISOString() };
  const agendamentos = useListarAgendamentos(
    { params: { ...params, ...(profissionalId ? { profissionalId } : {}) } },
    { query: { enabled: ativo, placeholderData: keepPreviousData, refetchInterval: 30_000 } },
  );
  const bloqueios = useListarBloqueios({ params }, { query: { enabled: ativo, placeholderData: keepPreviousData } });
  return { agendamentos, bloqueios };
}

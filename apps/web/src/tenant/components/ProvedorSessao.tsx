"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Sessao } from "@suite/cliente/tipos";

const ContextoSessao = createContext<Sessao | null>(null);

/** Disponibiliza a sessão (usuário, negócio, papel) que o layout do painel já leu no servidor. */
export function ProvedorSessao({ sessao, children }: { sessao: Sessao; children: ReactNode }) {
  return <ContextoSessao.Provider value={sessao}>{children}</ContextoSessao.Provider>;
}

export function useSessao(): Sessao {
  const s = useContext(ContextoSessao);
  if (!s) throw new Error("useSessao fora do painel");
  return s;
}

/** Fuso do negócio: todas as horas da tela usam ele, não o do navegador. */
export function useFusoDoNegocio(): string {
  return useSessao().negocio.fuso;
}

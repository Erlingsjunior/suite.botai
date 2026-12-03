"use client";
import { useTranslations } from "next-intl";
import { ErroApi } from "@suite/cliente";

type CorpoErro = { codigo?: string; mensagem?: string };

/** Traduz o `Erro` do contrato para o idioma da tela. */
export function useMensagemDeErro() {
  const t = useTranslations("erros");
  const tc = useTranslations("comum");
  return (erro: unknown): string => {
    if (erro instanceof ErroApi) {
      const corpo = erro.corpo as CorpoErro | undefined;
      if (corpo?.codigo && t.has(corpo.codigo as never)) return t(corpo.codigo as never);
    }
    return tc("erroGenerico");
  };
}

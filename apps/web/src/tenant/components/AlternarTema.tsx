"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { MoonIcon, SunIcon } from "lucide-react";
import { Botao } from "@/shared/ui/botao";

/** Claro / escuro, lembrado neste navegador. */
export function AlternarTema() {
  const t = useTranslations("comum");
  const [escuro, setEscuro] = useState(false);
  // Reaplica a preferência: se o React recriar o <html> (ex.: erro de hidratação), a classe some.
  useEffect(() => {
    let salvo: string | null = null;
    try {
      salvo = localStorage.getItem("suite-tema");
    } catch {
      // sem armazenamento
    }
    const ehEscuro = salvo ? salvo === "escuro" : matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", ehEscuro);
    setEscuro(ehEscuro);
  }, []);
  const alternar = () => {
    const novo = !escuro;
    document.documentElement.classList.toggle("dark", novo);
    try {
      localStorage.setItem("suite-tema", novo ? "escuro" : "claro");
    } catch {
      // navegador sem armazenamento: só não lembra
    }
    setEscuro(novo);
  };
  return (
    <Botao variante="fantasma" tamanho="icone" onClick={alternar} aria-label={escuro ? t("temaClaro") : t("temaEscuro")}>
      {escuro ? <SunIcon /> : <MoonIcon />}
    </Botao>
  );
}

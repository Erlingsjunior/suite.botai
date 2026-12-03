"use client";
import { useState } from "react";
import { useRouter as useRouterNext } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useAtualizarNegocio } from "@suite/cliente";
import { IDIOMAS, type Idioma } from "@suite/i18n";
import { gerarPaleta } from "@suite/tema";
import { Botao } from "@/shared/ui/botao";
import { Campo, Entrada, Selecao } from "@/shared/ui/campos";
import { Cartao, ConteudoCartao } from "@/shared/ui/cartao";
import { useMensagemDeErro } from "@/shared/hooks/useMensagemDeErro";
import { useSessao } from "./ProvedorSessao";

const FUSOS = [
  "America/Sao_Paulo",
  "America/Bahia",
  "America/Fortaleza",
  "America/Recife",
  "America/Belem",
  "America/Manaus",
  "America/Cuiaba",
  "America/Campo_Grande",
  "America/Porto_Velho",
  "America/Boa_Vista",
  "America/Rio_Branco",
  "America/Noronha",
  "America/Argentina/Buenos_Aires",
  "America/Montevideo",
  "America/Santiago",
  "America/Bogota",
  "America/Lima",
  "America/Mexico_City",
  "America/New_York",
  "Europe/Lisbon",
  "Europe/Madrid",
  "UTC",
];

/** 🎨 Nome, cor, fuso e idioma do negócio. A cor vira a paleta inteira, com contraste AA garantido. */
export function PaginaConfiguracoes() {
  const t = useTranslations();
  const { negocio, papel } = useSessao();
  const router = useRouterNext();
  const mensagemDeErro = useMensagemDeErro();
  const [nome, setNome] = useState(negocio.nome);
  const [cor, setCor] = useState(negocio.tema.primaria);
  const [fuso, setFuso] = useState(negocio.fuso);
  const [idiomaPadrao, setIdiomaPadrao] = useState<Idioma>(negocio.idiomaPadrao);
  const paleta = gerarPaleta({ primaria: cor });
  const salvar = useAtualizarNegocio({
    mutation: {
      onSuccess: () => {
        toast.success(t("configuracoes.salvo"));
        router.refresh();
      },
      onError: (e) => toast.error(mensagemDeErro(e)),
    },
  });
  const podeEditar = papel === "dono";

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="text-xl font-semibold">{t("configuracoes.titulo")}</h1>
        <p className="text-sm text-muted-foreground">{t("configuracoes.descricao")}</p>
      </div>
      <Cartao>
        <ConteudoCartao>
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              salvar.mutate({ data: { nome: nome.trim(), tema: { primaria: cor }, fuso, idiomaPadrao } });
            }}
          >
            <fieldset disabled={!podeEditar} className="contents">
              <Campo rotulo={t("configuracoes.nomeNegocio")} htmlFor="cfg-nome">
                <Entrada id="cfg-nome" required minLength={2} value={nome} onChange={(e) => setNome(e.target.value)} />
              </Campo>
              <Campo rotulo={t("configuracoes.plano")}>
                <p className="flex h-9 items-center text-sm">{t(`configuracoes.planos.${negocio.plano}`)}</p>
              </Campo>
              <Campo rotulo={t("configuracoes.corPrincipal")} htmlFor="cfg-cor" ajuda={t("configuracoes.corAjuda")}>
                <div className="flex items-center gap-2">
                  <input
                    id="cfg-cor"
                    type="color"
                    className="h-9 w-12 cursor-pointer rounded-md border bg-transparent"
                    value={cor}
                    onChange={(e) => setCor(e.target.value)}
                  />
                  <Entrada aria-label={t("configuracoes.corPrincipal")} className="w-28 font-mono" value={cor} onChange={(e) => setCor(e.target.value)} />
                </div>
              </Campo>
              <Campo rotulo={t("configuracoes.previa")}>
                {paleta.ok ? (
                  <div className="flex flex-wrap gap-2">
                    {[paleta.claro, paleta.escuro].map((p, i) => (
                      <span
                        key={i}
                        className="inline-flex h-9 items-center rounded-md px-4 text-sm font-medium"
                        style={{ background: p.primaria, color: p.primariaTexto }}
                      >
                        {t("configuracoes.botaoExemplo")}
                      </span>
                    ))}
                    <span
                      className="inline-flex h-9 items-center rounded-md px-4 text-sm"
                      style={{ background: paleta.claro.primariaSuave, color: paleta.claro.primariaSuaveTexto }}
                    >
                      {t("configuracoes.botaoExemplo")}
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-destructive">{t("configuracoes.corSemContraste")}</p>
                )}
              </Campo>
              <Campo rotulo={t("configuracoes.fuso")} htmlFor="cfg-fuso">
                <Selecao id="cfg-fuso" value={fuso} onChange={(e) => setFuso(e.target.value)}>
                  {(FUSOS.includes(fuso) ? FUSOS : [fuso, ...FUSOS]).map((f) => (
                    <option key={f} value={f}>
                      {f.replace(/_/g, " ")}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo={t("configuracoes.idiomaPadrao")} htmlFor="cfg-idioma">
                <Selecao id="cfg-idioma" value={idiomaPadrao} onChange={(e) => setIdiomaPadrao(e.target.value as Idioma)}>
                  {IDIOMAS.map((i) => (
                    <option key={i} value={i}>
                      {t(`idiomas.${i}`)}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <div className="sm:col-span-2">
                <Botao type="submit" disabled={!paleta.ok || salvar.isPending}>
                  {t("comum.salvar")}
                </Botao>
              </div>
            </fieldset>
          </form>
        </ConteudoCartao>
      </Cartao>
    </div>
  );
}

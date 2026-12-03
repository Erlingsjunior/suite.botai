import { gerarPaleta, TEMA_PADRAO, variaveisCss, type TemaNegocio } from "@suite/tema";

function bloco(seletor: string, vars: Record<string, string>) {
  return `${seletor}{${Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}`;
}

/** Aplica a cor do negócio nas variáveis do shadcn/ui (claro e escuro). Nenhum componente muda. */
export function EstiloDoTema({ tema }: { tema: TemaNegocio }) {
  const r = gerarPaleta(tema);
  const paleta = r.ok ? r : (gerarPaleta(TEMA_PADRAO) as Extract<typeof r, { ok: true }>);
  const css = bloco(":root", variaveisCss(paleta.claro)) + bloco(".dark", variaveisCss(paleta.escuro));
  return <style data-tema-negocio dangerouslySetInnerHTML={{ __html: css }} />;
}

import { ajustarLuminosidade, contraste, corValida, CONTRASTE_AA, hexParaRgb, rgbParaHsl } from "./cor";

export type TemaNegocio = {
  /** Cor principal do negócio, em hex (#0ea5e9). */
  primaria: string;
};

export const TEMA_PADRAO: TemaNegocio = { primaria: "#0e7490" };

const BRANCO = "#ffffff";
const PRETO = "#0a0a0a";

export type Paleta = {
  primaria: string;
  primariaTexto: string;
  primariaSuave: string;
  primariaSuaveTexto: string;
  anel: string;
};

export type ResultadoPaleta =
  | { ok: true; claro: Paleta; escuro: Paleta }
  | { ok: false; motivo: "cor_invalida" | "sem_contraste" };

/** Escolhe branco ou preto, o que tiver mais contraste sobre o fundo. */
export function textoSobre(fundo: string): string {
  return contraste(BRANCO, fundo) >= contraste(PRETO, fundo) ? BRANCO : PRETO;
}

/**
 * Escurece (ou clareia) a cor até o texto escolhido alcançar o contraste AA.
 * Devolve null se não houver como.
 */
function garantirAA(cor: string, direcao: "escurecer" | "clarear"): string | null {
  let atual = cor;
  const { l } = rgbParaHsl(hexParaRgb(cor));
  for (let passo = 0; passo <= 100; passo += 2) {
    const novaL = direcao === "escurecer" ? l - passo : l + passo;
    if (novaL < 0 || novaL > 100) break;
    atual = passo === 0 ? cor : ajustarLuminosidade(cor, novaL);
    if (contraste(textoSobre(atual), atual) >= CONTRASTE_AA) return atual;
  }
  return null;
}

/**
 * Gera a paleta do negócio (claro e escuro) a partir da cor principal,
 * conferindo o contraste AA. Se a cor original não passa, ajusta a luminosidade.
 */
export function gerarPaleta(tema: TemaNegocio): ResultadoPaleta {
  if (!corValida(tema.primaria)) return { ok: false, motivo: "cor_invalida" };
  const base = tema.primaria.startsWith("#") ? tema.primaria.toLowerCase() : `#${tema.primaria.toLowerCase()}`;

  const claro = garantirAA(base, "escurecer");
  const escuro = garantirAA(base, "clarear");
  if (!claro || !escuro) return { ok: false, motivo: "sem_contraste" };

  const montar = (primaria: string, modo: "claro" | "escuro"): Paleta => {
    const suave = ajustarLuminosidade(primaria, modo === "claro" ? 94 : 18);
    return {
      primaria,
      primariaTexto: textoSobre(primaria),
      primariaSuave: suave,
      primariaSuaveTexto: textoSobre(suave),
      anel: primaria,
    };
  };
  return { ok: true, claro: montar(claro, "claro"), escuro: montar(escuro, "escuro") };
}

/** Variáveis de CSS (as mesmas do shadcn/ui) para aplicar a paleta. */
export function variaveisCss(p: Paleta): Record<string, string> {
  return {
    "--primary": p.primaria,
    "--primary-foreground": p.primariaTexto,
    "--accent": p.primariaSuave,
    "--accent-foreground": p.primariaSuaveTexto,
    "--ring": p.anel,
  };
}

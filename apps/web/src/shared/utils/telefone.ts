/**
 * Telefone em E.164 (+5511999990000). "(11) 99999-0000", "11999990000" e
 * "+55 11 99999-0000" viram o mesmo número. Sem DDI, assume o Brasil (+55).
 * Devolve null quando não dá para entender como telefone.
 */
export function normalizarTelefone(entrada: string | null | undefined, ddiPadrao = "55"): string | null {
  if (!entrada) return null;
  const texto = entrada.trim();
  if (!texto) return null;
  let digitos = texto.replace(/\D/g, "");
  if (texto.startsWith("+")) {
    // já tem DDI
  } else if (digitos.startsWith("00")) {
    digitos = digitos.slice(2);
  } else if (ddiPadrao === "55" && digitos.startsWith("0") && (digitos.length === 11 || digitos.length === 12)) {
    // 0 + DDD (discagem nacional antiga)
    digitos = ddiPadrao + digitos.slice(1);
  } else if (ddiPadrao === "55" && (digitos.length === 10 || digitos.length === 11)) {
    digitos = ddiPadrao + digitos;
  } else if (ddiPadrao !== "55" && digitos.length <= 11) {
    digitos = ddiPadrao + digitos;
  }
  if (digitos.length < 10 || digitos.length > 15) return null;
  return `+${digitos}`;
}

/** +5511999990000 → (11) 99999-0000; outros países ficam em E.164. */
export function formatarTelefone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(e164);
  if (m) return `(${m[1]}) ${m[2]}-${m[3]}`;
  return e164;
}

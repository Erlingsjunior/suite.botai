/**
 * Cliente HTTP que o código gerado pelo Kubb usa (`importPath: "../../http"`).
 * Escrito à mão: é o único ponto que fala com o `fetch`.
 */

export type Metodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type RequestConfig<TDados = unknown> = {
  baseURL?: string;
  url?: string;
  method?: Metodo;
  params?: object;
  data?: TDados | FormData;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  responseType?: "json" | "text" | "blob";
};

export type ResponseConfig<TResposta = unknown> = {
  data: TResposta;
  status: number;
  statusText: string;
  headers: Headers;
};

/** Erro de uma chamada que não voltou 2xx. `corpo` segue o schema `Erro` do contrato. */
export class ErroApi<TCorpo = unknown> extends Error {
  constructor(
    readonly status: number,
    readonly corpo: TCorpo,
  ) {
    const mensagem =
      corpo && typeof corpo === "object" && "mensagem" in corpo ? String((corpo as { mensagem: unknown }).mensagem) : `HTTP ${status}`;
    super(mensagem);
    this.name = "ErroApi";
  }
}

export type ResponseErrorConfig<TCorpo = unknown> = ErroApi<TCorpo>;

export type Client = <TResposta, _TErro = unknown, TDados = unknown>(
  config: RequestConfig<TDados>,
) => Promise<ResponseConfig<TResposta>>;

let configPadrao: Partial<RequestConfig> = {};

/** Define a base (ex.: URL do servidor no celular) e cabeçalhos padrão (ex.: token). */
export function configurarCliente(config: Partial<RequestConfig>) {
  configPadrao = { ...configPadrao, ...config };
}

export function montarUrl(baseURL: string | undefined, url: string, params?: object): string {
  const busca = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params ?? {})) {
    if (valor === undefined || valor === null || valor === "") continue;
    busca.append(chave, String(valor));
  }
  const qs = busca.toString();
  return `${baseURL ?? ""}${url}${qs ? `?${qs}` : ""}`;
}

export const requisitar: Client = async <TResposta, _TErro, TDados>(config: RequestConfig<TDados>) => {
  const c = { ...configPadrao, ...config, headers: { ...configPadrao.headers, ...config.headers } };
  const corpo = c.data instanceof FormData ? c.data : c.data === undefined ? undefined : JSON.stringify(c.data);
  const headers: Record<string, string> = { ...c.headers };
  if (corpo !== undefined && !(corpo instanceof FormData)) headers["content-type"] ??= "application/json";

  const resposta = await fetch(montarUrl(c.baseURL, c.url ?? "", c.params), {
    method: c.method ?? "GET",
    headers,
    body: corpo,
    signal: c.signal,
    credentials: "same-origin",
  });

  const texto = resposta.status === 204 ? "" : await resposta.text();
  let dados: unknown = texto;
  if (texto && (resposta.headers.get("content-type") ?? "").includes("json")) dados = JSON.parse(texto);
  if (!texto) dados = undefined;

  if (!resposta.ok) throw new ErroApi(resposta.status, dados);
  return { data: dados as TResposta, status: resposta.status, statusText: resposta.statusText, headers: resposta.headers };
};

export default requisitar;

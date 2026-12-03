import "server-only";
/** 🔐 Sessão (só no servidor: rotas e layouts). */
export {
  COOKIE_SESSAO,
  DURACAO_SESSAO_MS,
  entrar,
  lerSessao,
  contextoDaSessao,
  modoDeAutenticacao,
  desenvolvimentoPermitido,
  type Sessao,
  type ModoAutenticacao,
} from "./server/sessao";
export { definirVerificadorFirebase, firebaseConfigurado, type VerificadorFirebase } from "./server/firebase";
export { sessaoDaPagina } from "./server/sessaoDaPagina";

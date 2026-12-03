/**
 * Esquema Drizzle da suíte (fase 1: negócio, equipe, itens de serviço, clientes e agenda).
 *
 * O SQL de verdade (RLS, exclusion constraint `sem_conflito`, checks) mora em
 * `migracoes/`. Este arquivo descreve as mesmas tabelas para as consultas tipadas.
 * Um teste confere que os dois batem (db/__tests__/esquema.test.ts).
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const negocioId = () =>
  uuid("negocio_id")
    .notNull()
    .references(() => negocios.id, { onDelete: "cascade" });
const instante = (nome: string) => timestamp(nome, { withTimezone: true, mode: "date" });
const criadoEm = () => instante("criado_em").notNull().defaultNow();

export type TemaNegocioBanco = { primaria: string };

export const negocios = pgTable("negocios", {
  id: id(),
  nome: text("nome").notNull(),
  slug: text("slug").notNull().unique(),
  plano: text("plano", { enum: ["bot", "bot_agenda", "bot_suite", "bot_suite_ia"] }).notNull().default("bot_agenda"),
  iaAtiva: boolean("ia_ativa").notNull().default(false),
  fuso: text("fuso").notNull().default("America/Sao_Paulo"),
  idiomaPadrao: text("idioma_padrao", { enum: ["pt-BR", "es", "en"] }).notNull().default("pt-BR"),
  tema: jsonb("tema").$type<TemaNegocioBanco>().notNull().default({ primaria: "#0e7490" }),
  logoPath: text("logo_path"),
  botId: text("bot_id"),
  criadoEm: criadoEm(),
});

export const usuarios = pgTable("usuarios", {
  id: id(),
  firebaseUid: text("firebase_uid").notNull().unique(),
  email: text("email").notNull(),
  nome: text("nome").notNull(),
  idioma: text("idioma", { enum: ["pt-BR", "es", "en"] }).notNull().default("pt-BR"),
  criadoEm: criadoEm(),
});

export const profissionais = pgTable("profissionais", {
  id: id(),
  negocioId: negocioId(),
  nome: text("nome").notNull(),
  cor: text("cor").notNull().default("#0e7490"),
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: criadoEm(),
});

export const membros = pgTable(
  "membros",
  {
    negocioId: negocioId(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    papel: text("papel", { enum: ["dono", "gerente", "funcionario"] }).notNull(),
    profissionalId: uuid("profissional_id").references(() => profissionais.id, { onDelete: "set null" }),
    criadoEm: criadoEm(),
  },
  (t) => [primaryKey({ columns: [t.negocioId, t.usuarioId] })],
);

export const expedientes = pgTable("expedientes", {
  id: id(),
  negocioId: negocioId(),
  /** Nulo = expediente do negócio todo (vale para quem não tem expediente próprio). */
  profissionalId: uuid("profissional_id").references(() => profissionais.id, { onDelete: "cascade" }),
  diaSemana: smallint("dia_semana").notNull(),
  inicio: time("inicio").notNull(),
  fim: time("fim").notNull(),
});

export const bloqueios = pgTable("bloqueios", {
  id: id(),
  negocioId: negocioId(),
  /** Nulo = vale para todos os profissionais (feriado, reforma…). */
  profissionalId: uuid("profissional_id").references(() => profissionais.id, { onDelete: "cascade" }),
  inicio: instante("inicio").notNull(),
  fim: instante("fim").notNull(),
  motivo: text("motivo").notNull(),
  criadoEm: criadoEm(),
});

export const itens = pgTable("itens", {
  id: id(),
  negocioId: negocioId(),
  tipo: text("tipo", { enum: ["servico", "produto"] }).notNull(),
  nome: text("nome").notNull(),
  descricao: text("descricao").notNull().default(""),
  precoCentavos: integer("preco_centavos").notNull(),
  duracaoMin: integer("duracao_min"),
  estoque: integer("estoque"),
  estoqueMinimo: integer("estoque_minimo"),
  cicloRecompraDias: integer("ciclo_recompra_dias"),
  ativo: boolean("ativo").notNull().default(true),
  imagemPath: text("imagem_path"),
  criadoEm: criadoEm(),
});

export const profissionalServicos = pgTable(
  "profissional_servicos",
  {
    negocioId: negocioId(),
    profissionalId: uuid("profissional_id")
      .notNull()
      .references(() => profissionais.id, { onDelete: "cascade" }),
    itemId: uuid("item_id")
      .notNull()
      .references(() => itens.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.profissionalId, t.itemId] })],
);

export const clientes = pgTable("clientes", {
  id: id(),
  negocioId: negocioId(),
  nome: text("nome").notNull(),
  telefoneE164: text("telefone_e164"),
  emailNormalizado: text("email_normalizado"),
  origem: text("origem", { enum: ["manual", "planilha", "bot"] }).notNull().default("manual"),
  consentimentoEm: instante("consentimento_em"),
  observacoes: text("observacoes").notNull().default(""),
  criadoEm: criadoEm(),
});

export const STATUS_AGENDAMENTO = ["marcado", "confirmado", "chegou", "atendido", "faltou", "cancelado"] as const;
export type StatusAgendamento = (typeof STATUS_AGENDAMENTO)[number];

export const agendamentos = pgTable("agendamentos", {
  id: id(),
  negocioId: negocioId(),
  clienteId: uuid("cliente_id")
    .notNull()
    .references(() => clientes.id),
  profissionalId: uuid("profissional_id")
    .notNull()
    .references(() => profissionais.id),
  itemId: uuid("item_id")
    .notNull()
    .references(() => itens.id),
  inicio: instante("inicio").notNull(),
  fim: instante("fim").notNull(),
  status: text("status", { enum: STATUS_AGENDAMENTO }).notNull().default("marcado"),
  origem: text("origem", { enum: ["painel", "bot"] }).notNull(),
  precoCentavos: integer("preco_centavos").notNull(),
  criadoEm: criadoEm(),
  atualizadoEm: instante("atualizado_em").notNull().defaultNow(),
});

export const auditoria = pgTable("auditoria", {
  id: id(),
  negocioId: negocioId(),
  usuarioId: uuid("usuario_id"),
  acao: text("acao").notNull(),
  entidade: text("entidade").notNull(),
  entidadeId: uuid("entidade_id"),
  antes: jsonb("antes"),
  depois: jsonb("depois"),
  em: instante("em").notNull().defaultNow(),
});

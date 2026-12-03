/**
 * Migração 0001: tabelas da fase 1, Row Level Security e a garantia de horário sem conflito.
 *
 * Guardada como texto em TypeScript (e não como .sql solto) para ir junto no bundle do
 * Next/Vercel sem depender de caminho de arquivo em tempo de execução.
 */
export const migracao0001 = /* sql */ `
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE negocios (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome          text NOT NULL,
  slug          text NOT NULL UNIQUE,
  plano         text NOT NULL DEFAULT 'bot_agenda' CHECK (plano IN ('bot','bot_agenda','bot_suite','bot_suite_ia')),
  ia_ativa      boolean NOT NULL DEFAULT false,
  fuso          text NOT NULL DEFAULT 'America/Sao_Paulo',
  idioma_padrao text NOT NULL DEFAULT 'pt-BR' CHECK (idioma_padrao IN ('pt-BR','es','en')),
  tema          jsonb NOT NULL DEFAULT '{"primaria":"#0e7490"}',
  logo_path     text,
  bot_id        text,
  criado_em     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usuarios (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid text NOT NULL UNIQUE,
  email        text NOT NULL,
  nome         text NOT NULL,
  idioma       text NOT NULL DEFAULT 'pt-BR' CHECK (idioma IN ('pt-BR','es','en')),
  criado_em    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE profissionais (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  nome       text NOT NULL,
  cor        text NOT NULL DEFAULT '#0e7490' CHECK (cor ~ '^#[0-9a-fA-F]{6}$'),
  ativo      boolean NOT NULL DEFAULT true,
  criado_em  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (negocio_id, id)
);

CREATE TABLE membros (
  negocio_id      uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  usuario_id      uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  papel           text NOT NULL CHECK (papel IN ('dono','gerente','funcionario')),
  profissional_id uuid REFERENCES profissionais(id) ON DELETE SET NULL,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (negocio_id, usuario_id)
);

CREATE TABLE expedientes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id      uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  profissional_id uuid REFERENCES profissionais(id) ON DELETE CASCADE,
  dia_semana      smallint NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  inicio          time NOT NULL,
  fim             time NOT NULL,
  CHECK (fim > inicio)
);
CREATE INDEX expedientes_profissional ON expedientes (negocio_id, profissional_id, dia_semana);

CREATE TABLE bloqueios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id      uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  profissional_id uuid REFERENCES profissionais(id) ON DELETE CASCADE,
  inicio          timestamptz NOT NULL,
  fim             timestamptz NOT NULL,
  motivo          text NOT NULL,
  criado_em       timestamptz NOT NULL DEFAULT now(),
  CHECK (fim > inicio)
);
CREATE INDEX bloqueios_periodo ON bloqueios USING gist (negocio_id, tstzrange(inicio, fim));

CREATE TABLE itens (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id          uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  tipo                text NOT NULL CHECK (tipo IN ('servico','produto')),
  nome                text NOT NULL,
  descricao           text NOT NULL DEFAULT '',
  preco_centavos      integer NOT NULL CHECK (preco_centavos >= 0),
  duracao_min         integer CHECK (duracao_min BETWEEN 5 AND 720),
  estoque             integer,
  estoque_minimo      integer,
  ciclo_recompra_dias integer,
  ativo               boolean NOT NULL DEFAULT true,
  imagem_path         text,
  criado_em           timestamptz NOT NULL DEFAULT now(),
  CHECK (tipo <> 'servico' OR duracao_min IS NOT NULL)
);

CREATE TABLE profissional_servicos (
  negocio_id      uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  profissional_id uuid NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
  item_id         uuid NOT NULL REFERENCES itens(id) ON DELETE CASCADE,
  PRIMARY KEY (profissional_id, item_id)
);

CREATE TABLE clientes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id        uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  nome              text NOT NULL,
  telefone_e164     text,
  email_normalizado text,
  origem            text NOT NULL DEFAULT 'manual' CHECK (origem IN ('manual','planilha','bot')),
  consentimento_em  timestamptz,
  observacoes       text NOT NULL DEFAULT '',
  criado_em         timestamptz NOT NULL DEFAULT now()
);
-- Um telefone e um e-mail aparecem uma vez só entre os clientes de cada negócio.
CREATE UNIQUE INDEX clientes_telefone_unico ON clientes (negocio_id, telefone_e164) WHERE telefone_e164 IS NOT NULL;
CREATE UNIQUE INDEX clientes_email_unico ON clientes (negocio_id, email_normalizado) WHERE email_normalizado IS NOT NULL;

CREATE TABLE agendamentos (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id      uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  cliente_id      uuid NOT NULL REFERENCES clientes(id),
  profissional_id uuid NOT NULL REFERENCES profissionais(id),
  item_id         uuid NOT NULL REFERENCES itens(id),
  inicio          timestamptz NOT NULL,
  fim             timestamptz NOT NULL,
  status          text NOT NULL DEFAULT 'marcado'
                  CHECK (status IN ('marcado','confirmado','chegou','atendido','faltou','cancelado')),
  origem          text NOT NULL CHECK (origem IN ('painel','bot')),
  preco_centavos  integer NOT NULL CHECK (preco_centavos >= 0),
  criado_em       timestamptz NOT NULL DEFAULT now(),
  atualizado_em   timestamptz NOT NULL DEFAULT now(),
  CHECK (fim > inicio),
  -- O profissional precisa ser do mesmo negócio do agendamento.
  FOREIGN KEY (negocio_id, profissional_id) REFERENCES profissionais (negocio_id, id)
);
CREATE INDEX agendamentos_periodo ON agendamentos (negocio_id, inicio);

-- Horário sem conflito, garantido pelo banco: dois agendamentos ativos do mesmo
-- profissional nunca se sobrepõem. Intervalo meio-aberto [inicio, fim): 09:00–09:30
-- e 09:30–10:00 não conflitam.
ALTER TABLE agendamentos ADD CONSTRAINT sem_conflito
  EXCLUDE USING gist (
    profissional_id WITH =,
    tstzrange(inicio, fim) WITH &&
  ) WHERE (status NOT IN ('cancelado', 'faltou'));

CREATE TABLE auditoria (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  negocio_id  uuid NOT NULL REFERENCES negocios(id) ON DELETE CASCADE,
  usuario_id  uuid,
  acao        text NOT NULL,
  entidade    text NOT NULL,
  entidade_id uuid,
  antes       jsonb,
  depois      jsonb,
  em          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX auditoria_entidade ON auditoria (negocio_id, entidade, entidade_id);

-- ─── Row Level Security ──────────────────────────────────────────────────────
-- O código roda as consultas do painel com o papel suite_app e o negócio da sessão
-- em app.negocio_id (ver db/contexto.ts). Mesmo que uma consulta esqueça o filtro,
-- o Postgres só devolve linhas do negócio da sessão.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'suite_app') THEN
    CREATE ROLE suite_app NOLOGIN;
  END IF;
END $$;
GRANT suite_app TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO suite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO suite_app;
REVOKE INSERT, DELETE ON negocios FROM suite_app;
REVOKE UPDATE, DELETE ON auditoria FROM suite_app;

CREATE FUNCTION negocio_da_sessao() RETURNS uuid
  LANGUAGE sql STABLE
  AS $f$ SELECT NULLIF(current_setting('app.negocio_id', true), '')::uuid $f$;

ALTER TABLE negocios ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON negocios USING (id = negocio_da_sessao()) WITH CHECK (id = negocio_da_sessao());

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON usuarios USING (
  EXISTS (SELECT 1 FROM membros m WHERE m.usuario_id = usuarios.id AND m.negocio_id = negocio_da_sessao())
);

ALTER TABLE profissionais ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON profissionais USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE membros ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON membros USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE expedientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON expedientes USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE bloqueios ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON bloqueios USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE itens ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON itens USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE profissional_servicos ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON profissional_servicos USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON clientes USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE agendamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON agendamentos USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
ALTER TABLE auditoria ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento ON auditoria USING (negocio_id = negocio_da_sessao()) WITH CHECK (negocio_id = negocio_da_sessao());
`;

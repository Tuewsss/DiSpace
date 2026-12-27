-- Contador de cliques em "Baixar", por mês (UTC) e região. Nada aqui identifica quem baixou.
-- Rodar uma vez no console do banco D1, no painel da Cloudflare.
CREATE TABLE IF NOT EXISTS downloads (
  month  TEXT NOT NULL,
  region TEXT NOT NULL,
  total  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (month, region)
);

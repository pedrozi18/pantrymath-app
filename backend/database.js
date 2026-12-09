// Fase 1 — Criação automática do ficheiro pantrymath.db e das tabelas.

const path = require('node:path');
const sqlite3 = require('sqlite3');

const CAMINHO_BD = process.env.PANTRYMATH_DB || path.join(__dirname, 'pantrymath.db');
const db = new sqlite3.Database(CAMINHO_BD);

const CATEGORIAS_INICIAIS = [
  'Lacticínios',
  'Mercearia',
  'Frescos',
  'Limpeza',
  'Bebidas',
  'Talho',
];

const ESQUEMA = `
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS utilizadores (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    nome          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    data_registo  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS categorias (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS produtos (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utilizador        INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
    id_categoria         INTEGER NOT NULL REFERENCES categorias(id),
    nome                 TEXT NOT NULL,
    quantidade_atual     REAL NOT NULL DEFAULT 0 CHECK (quantidade_atual >= 0),
    unidade_medida       TEXT NOT NULL DEFAULT 'Un',
    custo_unitario       REAL NOT NULL DEFAULT 0 CHECK (custo_unitario >= 0),
    data_validade        TEXT,
    taxa_consumo_diario  REAL NOT NULL DEFAULT 0 CHECK (taxa_consumo_diario >= 0)
  );

  CREATE TABLE IF NOT EXISTS historico_movimentos (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    id_produto          INTEGER NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
    quantidade_alterada REAL NOT NULL,
    tipo_movimento      TEXT NOT NULL CHECK (tipo_movimento IN ('entrada', 'consumo')),
    data_movimento      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS compras (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    id_utilizador INTEGER NOT NULL REFERENCES utilizadores(id) ON DELETE CASCADE,
    total         REAL NOT NULL DEFAULT 0,
    num_itens     INTEGER NOT NULL DEFAULT 0,
    resumo        TEXT NOT NULL DEFAULT '',
    data_compra   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE INDEX IF NOT EXISTS idx_produtos_utilizador ON produtos(id_utilizador);
  CREATE INDEX IF NOT EXISTS idx_produtos_categoria ON produtos(id_categoria);
  CREATE INDEX IF NOT EXISTS idx_historico_produto_data
    ON historico_movimentos(id_produto, data_movimento);
  CREATE INDEX IF NOT EXISTS idx_compras_utilizador_data
    ON compras(id_utilizador, data_compra);
`;

function executar(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, parametros, function tratarResultado(erro) {
      if (erro) return reject(erro);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function obter(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, parametros, (erro, linha) => (erro ? reject(erro) : resolve(linha)));
  });
}

function todos(sql, parametros = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, parametros, (erro, linhas) => (erro ? reject(erro) : resolve(linhas)));
  });
}

let filaTransacoes = Promise.resolve();

function transacao(callback) {
  const execucao = filaTransacoes.then(async () => {
    await executar('BEGIN TRANSACTION');
    try {
      const resultado = await callback();
      await executar('COMMIT');
      return resultado;
    } catch (erro) {
      await executar('ROLLBACK');
      throw erro;
    }
  });

  filaTransacoes = execucao.catch(() => undefined);
  return execucao;
}

function inicializar() {
  return new Promise((resolve, reject) => {
    db.exec(ESQUEMA, async (erro) => {
      if (erro) return reject(erro);

      try {
        for (const nome of CATEGORIAS_INICIAIS) {
          await executar('INSERT OR IGNORE INTO categorias (nome) VALUES (?)', [nome]);
        }
        resolve(db);
      } catch (erroCategoria) {
        reject(erroCategoria);
      }
    });
  });
}

function fechar() {
  return new Promise((resolve, reject) => {
    db.close((erro) => (erro ? reject(erro) : resolve()));
  });
}

module.exports = {
  CAMINHO_BD,
  db,
  executar,
  obter,
  todos,
  transacao,
  inicializar,
  fechar,
};